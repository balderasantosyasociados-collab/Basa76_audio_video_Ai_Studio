import os
import re
import json
import time
import wave
import shutil
import requests
import numpy as np
from urllib.parse import urlparse
from datetime import datetime, timezone

try:
    import streamlit as st
except Exception:
    st = None

try:
    from github import Github, Auth
except Exception:
    Github = None
    Auth = None

try:
    from google import genai
    from google.genai import types
except Exception:
    genai = None
    types = None


FREE_TEXT_MODELS = ("gemini-4-hydrogen", "gemini-3.1-flash-lite")


def is_safe_public_https(raw_url: str) -> bool:
    """Valida que la URL externa use HTTPS público (previene SSRF a red interna)."""
    try:
        parsed = urlparse(raw_url.strip())
        if parsed.scheme != "https" or not parsed.hostname:
            return False
        host = parsed.hostname.lower()
        if host in ("localhost", "0.0.0.0", "[::1]") or host.endswith((".local", ".internal")):
            return False
        if re.match(r"^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.)", host):
            return False
        return True
    except Exception:
        return False


class BasaAutonomousCore:
    """Núcleo autónomo 24/7: auto-reparación <5s, síntesis WAV, IA v1beta y Multi-Nube."""

    def __init__(self):
        self.backup_dir = ".basa_cloud_mirror"
        self.media_dir = "basa_media_vault"
        os.makedirs(self.backup_dir, exist_ok=True)
        os.makedirs(self.media_dir, exist_ok=True)
        self.load_runtime_secrets()

    def get_secret(self, key: str, default: str = "") -> str:
        """Lee secretos desde st.secrets (si aplica) o variables de entorno de producción."""
        if st is not None:
            try:
                if f"sec_{key}" in st.session_state and st.session_state[f"sec_{key}"]:
                    return str(st.session_state[f"sec_{key}"]).strip()
                if key in st.secrets:
                    return str(st.secrets[key]).strip()
            except Exception:
                pass
        return os.getenv(key, default).strip()

    def load_runtime_secrets(self):
        self.backend_url = self.get_secret("BACKEND", "").rstrip("/")
        self.gemini_key = self.get_secret("GEMINI_API_KEY", "")
        self.github_token = self.get_secret("GITHUB_TOKEN", "")
        self.github_repo = self.get_secret("GITHUB_REPO", "")
        self.webhook_url = self.get_secret("BACKUP_WEBHOOK_URL", "") or self.get_secret("WEBHOOK_URL", "")
        self.firebase_json = self.get_secret("FIREBASE_CREDENTIALS", "")

    def get_gemini_client(self):
        """Inicializa el cliente oficial google-genai en versión v1beta."""
        if not self.gemini_key or self.gemini_key == "MY_GEMINI_API_KEY" or genai is None or types is None:
            return None
        return genai.Client(
            api_key=self.gemini_key,
            http_options=types.HttpOptions(api_version="v1beta"),
        )

    def validate_repo_name(self, repo_name: str) -> bool:
        """Valida formato estricto propietario/repositorio antes de operar en GitHub."""
        return bool(re.match(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$", repo_name.strip()))

    def check_backend_health(self) -> dict:
        """Verifica si el servidor Render/Backend está activo o si entra en modo espejo."""
        if not self.backend_url:
            return {"online": False, "mode": "ESPEJO LOCAL (GEMINI DIRECTO)", "latency_ms": 0}
        t0 = time.time()
        for endpoint in ("/api/health", "/health"):
            try:
                r = requests.get(f"{self.backend_url}{endpoint}", timeout=4)
                ms = int((time.time() - t0) * 1000)
                if r.status_code < 400:
                    return {"online": True, "mode": "BACKEND CLOUD ACTIVO", "latency_ms": ms}
            except requests.exceptions.SSLError:
                return {"online": False, "mode": "CERTIFICADO SSL INVÁLIDO (ESPEJO LOCAL)", "latency_ms": 0}
            except Exception:
                continue
        return {"online": False, "mode": "RESPALDO AUTÓNOMO ACTIVO", "latency_ms": 0}

    def create_snapshot_backup(
        self,
        files=("app.py", "basa_ai_engine.py", "dev_console.py", "backend.py", "requirements.txt"),
    ) -> list:
        """Crea copia de seguridad íntegra en .basa_cloud_mirror para recuperación <5s."""
        backed_up = []
        for f in files:
            if os.path.exists(f):
                try:
                    with open(f, "r", encoding="utf-8") as src:
                        content = src.read()
                    if f.endswith(".py"):
                        compile(content, f, "exec")
                    elif f.endswith(".json"):
                        json.loads(content)
                    shutil.copy2(f, os.path.join(self.backup_dir, f"{os.path.basename(f)}.bak"))
                    backed_up.append(f)
                except Exception:
                    pass
        return backed_up

    def self_heal_watchdog(
        self,
        target_files=("app.py", "basa_ai_engine.py", "dev_console.py", "backend.py"),
    ) -> list:
        """Motor de análisis y auto-reparación en < 5 segundos ante corrupción o fallos."""
        t_start = time.time()
        reports = []
        client = self.get_gemini_client()

        for fname in target_files:
            base_name = os.path.basename(fname)
            bak_path = os.path.join(self.backup_dir, f"{base_name}.bak")

            if not os.path.exists(fname):
                if os.path.exists(bak_path):
                    shutil.copy2(bak_path, fname)
                    reports.append(
                        f"Restaurado {fname} desde espejo local en {time.time() - t_start:.2f}s"
                    )
                continue

            code = ""
            try:
                with open(fname, "r", encoding="utf-8") as f:
                    code = f.read()
                if len(code.strip()) < 20:
                    raise ValueError("Archivo vacío o truncado")
                if fname.endswith(".py"):
                    compile(code, fname, "exec")
                elif fname.endswith(".json"):
                    json.loads(code)
                shutil.copy2(fname, bak_path)
            except Exception as err:
                repaired = False
                if client and (time.time() - t_start) < 3.5:
                    for model_name in FREE_TEXT_MODELS:
                        try:
                            prompt = (
                                f"Corrige el siguiente error de sintaxis o corrupción en {fname}: {err}.\n"
                                f"Devuelve ÚNICAMENTE el código completo y válido sin bloques markdown:\n\n{code[:12000]}"
                            )
                            resp = client.models.generate_content(
                                model=model_name,
                                contents=prompt,
                            )
                            raw_text = (resp.text or "").strip()
                            fixed_code = re.sub(r"^```[a-zA-Z]*\n?|```$", "", raw_text).strip()
                            if fname.endswith(".py"):
                                compile(fixed_code, fname, "exec")
                            elif fname.endswith(".json"):
                                json.loads(fixed_code)
                            with open(fname, "w", encoding="utf-8") as out:
                                out.write(fixed_code)
                            shutil.copy2(fname, bak_path)
                            reports.append(
                                f"Auto-reparado {fname} con {model_name} en {time.time() - t_start:.2f}s"
                            )
                            repaired = True
                            break
                        except Exception:
                            continue

                if not repaired:
                    if os.path.exists(bak_path):
                        shutil.copy2(bak_path, fname)
                        reports.append(
                            f"Recuperado {fname} desde snapshot verificado en {time.time() - t_start:.2f}s"
                        )
                    else:
                        reports.append(f"Alerta en {fname}: {err} (sin snapshot previo)")

        if not reports:
            reports.append(f"Integridad 100/100 verificada en {time.time() - t_start:.2f}s")
        return reports

    def synthesize_wav_track(self, title: str, bpm: int = 122, duration_sec: int = 12) -> str:
        """Sintetiza una pista WAV armónica estéreo real lista para emitir o consumir vía API."""
        sample_rate = 44100
        safe_bpm = max(60, min(180, int(bpm or 122)))
        dur = max(4, min(30, int(duration_sec or 12)))
        t = np.linspace(0, dur, int(sample_rate * dur), endpoint=False)
        beat_freq = safe_bpm / 60.0

        # Progresión de acordes Am - F - C - G con envolvente suave y sub-bajo
        step = np.floor(t * (beat_freq / 2.0)).astype(int) % 4
        roots = np.select(
            [step == 0, step == 1, step == 2, step == 3],
            [220.0, 174.61, 261.63, 196.0],
        )
        left = (
            0.30 * np.sin(2 * np.pi * roots * t)
            + 0.22 * np.sin(2 * np.pi * (roots * 1.25) * t)
            + 0.16 * np.sin(2 * np.pi * (roots * 1.5) * t)
            + 0.18 * np.sin(2 * np.pi * (roots * 0.5) * t)
        )
        right = (
            0.28 * np.sin(2 * np.pi * roots * t + 0.35)
            + 0.24 * np.sin(2 * np.pi * (roots * 1.25) * t + 0.55)
            + 0.18 * np.sin(2 * np.pi * (roots * 1.5) * t + 0.2)
            + 0.18 * np.sin(2 * np.pi * (roots * 0.5) * t)
        )
        pulse = 0.55 + 0.45 * np.sin(2 * np.pi * beat_freq * t) ** 2
        fade_samples = min(int(sample_rate * 0.4), len(t) // 4)
        env = np.ones_like(t)
        if fade_samples > 0:
            env[:fade_samples] = np.linspace(0.0, 1.0, fade_samples)
            env[-fade_samples:] = np.linspace(1.0, 0.0, fade_samples)

        left_pcm = (np.clip(left * pulse * env, -0.92, 0.92) * 32767).astype(np.int16)
        right_pcm = (np.clip(right * pulse * env, -0.92, 0.92) * 32767).astype(np.int16)
        stereo = np.column_stack((left_pcm, right_pcm)).ravel()

        safe_name = re.sub(r"[^a-zA-Z0-9_-]", "_", title)[:40] or "BASA_Track"
        filename = os.path.join(self.media_dir, f"{safe_name}_{int(time.time())}.wav")
        with wave.open(filename, "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(sample_rate)
            wf.writeframes(stereo.tobytes())
        return filename

    def replicate_multicloud(self, data: dict) -> dict:
        """Guarda y sincroniza la producción en Bóveda Local, Espejo, GitHub y Webhook HTTPS."""
        status: dict = {"local_vault": False, "mirror_backup": False, "github": False, "webhook": False}

        vault_file = os.path.join(self.media_dir, "basa_multicloud_catalog.json")
        catalog = []
        if os.path.exists(vault_file):
            try:
                with open(vault_file, "r", encoding="utf-8") as f:
                    loaded = json.load(f)
                    if isinstance(loaded, list):
                        catalog = loaded
            except Exception:
                catalog = []

        catalog.insert(0, data)
        catalog = catalog[:200]
        content_str = json.dumps(catalog, indent=2, ensure_ascii=False)
        with open(vault_file, "w", encoding="utf-8") as f:
            f.write(content_str)
        status["local_vault"] = True

        try:
            mirror_vault = os.path.join(self.backup_dir, "basa_multicloud_catalog.json.bak")
            with open(mirror_vault, "w", encoding="utf-8") as mf:
                mf.write(content_str)
            status["mirror_backup"] = True
        except Exception:
            pass

        if self.github_token and Github is not None and Auth is not None and self.validate_repo_name(self.github_repo):
            try:
                g = Github(auth=Auth.Token(self.github_token))
                repo = g.get_repo(self.github_repo)
                gh_path = "catalog/basa_multicloud_catalog.json"
                try:
                    existing = repo.get_contents(gh_path)
                    repo.update_file(
                        gh_path,
                        f"Sync autónomo BASA {data.get('timestamp', '')}",
                        content_str,
                        existing.sha,
                    )
                except Exception:
                    repo.create_file(
                        gh_path,
                        f"Init catálogo BASA {data.get('timestamp', '')}",
                        content_str,
                    )
                status["github"] = True
            except Exception as e:
                status["github_error"] = str(e)

        if self.webhook_url and is_safe_public_https(self.webhook_url):
            try:
                r = requests.post(self.webhook_url, json=data, timeout=6)
                status["webhook"] = r.status_code < 400
            except Exception as e:
                status["webhook_error"] = str(e)

        return status

    def generate_trending_production(self) -> dict:
        """Analiza tendencias actuales con Gemini v1beta (modelos gratuitos), crea guion 5K y pista WAV."""
        client = self.get_gemini_client()
        timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        trend_data: dict = {
            "timestamp": timestamp,
            "tema_tendencia": "Fusión Urbana & Cine Inspiracional 5K",
            "titulo_cancion": "Pulso Orbital Banda A",
            "bpm": 124,
            "guion_locutor": "Estás escuchando BASA Radio AI Studio en transmisión autónoma Dual-Band 24/7.",
            "concepto_serie_5k": {
                "titulo": "Horizonte Vivo: Archivo 5K",
                "sinopsis": "Una red creativa global transforma historias reales en cine 5K y música sin fronteras.",
                "resolucion": "5120x2880 (5K UHD)",
                "estado": "Listo para render en Estudio",
            },
        }

        if client:
            prompt = (
                "Analiza las tendencias actuales de música global/urbana y cine/series 5K. "
                "Responde SOLO en JSON válido con las claves: "
                "tema_tendencia, titulo_cancion, bpm (entero entre 90 y 135), "
                "guion_locutor (máximo 25 palabras), concepto_serie_5k (objeto con titulo, sinopsis)."
            )
            last_err = None
            for model_name in FREE_TEXT_MODELS:
                try:
                    res = client.models.generate_content(
                        model=model_name,
                        contents=prompt,
                        config=types.GenerateContentConfig(response_mime_type="application/json"),
                    )
                    parsed = json.loads((res.text or "{}").strip())
                    if isinstance(parsed, dict):
                        trend_data.update(parsed)
                        trend_data["modelo_ia"] = model_name
                        last_err = None
                        break
                except Exception as err:
                    last_err = err
                    continue
            if last_err is not None:
                trend_data["nota_motor"] = f"Respaldo autónomo tras pico temporal IA ({last_err})"

        wav_path = self.synthesize_wav_track(
            str(trend_data.get("titulo_cancion", "BASA_Track")),
            int(trend_data.get("bpm", 122) or 122),
        )
        trend_data["archivo_wav"] = wav_path
        trend_data["replicated_nodes"] = self.replicate_multicloud(trend_data)
        return trend_data
