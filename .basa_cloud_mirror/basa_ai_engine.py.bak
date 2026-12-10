import base64
import json
import os
import re
import struct
import time
from typing import Any, Dict, List, Optional
import requests


DEFAULT_PUBLIC_BACKEND = "https://ais-pre-zdpzb5ujkvcbvfp2pcptic-736985248324.us-west2.run.app"

FULL_MENU_ITEMS = [
    "Estudio en Vivo",
    "IA Musical Autónoma",
    "Crear Espacio",
    "BASA-Estreno 5K",
    "Cine y Series 5K HD",
    "Control Master & Streamlit",
    "Auto-Reparación IA 5s",
    "Suite DevOps & Nube",
    "Mi Música",
    "Programas y Listas",
    "Emisoras Online",
    "Ecualizador y Ajustes",
]

WORLD_GENRES = [
    "Reggaetón Melódico",
    "Salsa Brava",
    "Bachata Urbana",
    "Merengue Típico",
    "Cumbia / Tropical",
    "Pop Urbano / Global",
    "Afrobeats",
    "Synthwave Nocturno",
    "Orquestal Cinematográfico",
    "Gospel Contemporáneo",
    "K-Pop",
    "House Electrónico",
    "Jazz / Nu-Jazz",
]


class BasaAutonomousEngine:
    """Motor autónomo Python SSL-safe para Streamlit con respaldo directo a Gemini API."""

    def __init__(
        self,
        backend_url: Optional[str] = None,
        gemini_api_key: Optional[str] = None,
        timeout: int = 25,
    ) -> None:
        raw = backend_url or os.getenv("BACKEND") or DEFAULT_PUBLIC_BACKEND
        raw = str(raw).strip().rstrip("/")
        if not raw or "TU_BACKEND" in raw:
            raw = DEFAULT_PUBLIC_BACKEND
        self.backend = raw
        self.gemini_api_key = (gemini_api_key or os.getenv("GEMINI_API_KEY") or "").strip()
        self.timeout = timeout
        self.last_error: Optional[str] = None
        self.backend_online: bool = False

    def _safe_request(
        self,
        method: str,
        path: str,
        payload: Optional[Dict[str, Any]] = None,
        timeout: Optional[int] = None,
    ) -> Optional[Dict[str, Any]]:
        url = f"{self.backend}{path}"
        try:
            resp = requests.request(
                method=method,
                url=url,
                json=payload,
                timeout=timeout or self.timeout,
            )
            if resp.status_code >= 400:
                try:
                    err_json = resp.json()
                    self.last_error = err_json.get("error") or f"HTTP {resp.status_code}"
                except Exception:
                    self.last_error = f"HTTP {resp.status_code}"
                return None
            self.backend_online = True
            self.last_error = None
            return resp.json()
        except requests.exceptions.SSLError:
            self.backend_online = False
            self.last_error = (
                "El dominio configurado en BACKEND no tiene certificado SSL válido. "
                "Usa tu URL pública de Render o AI Studio en Streamlit Secrets (BACKEND) "
                "o activa el modo autónomo con GEMINI_API_KEY."
            )
            return None
        except requests.exceptions.RequestException as err:
            self.backend_online = False
            self.last_error = f"Conexión en espera con backend ({err.__class__.__name__})."
            return None
        except ValueError:
            self.backend_online = False
            self.last_error = "Respuesta no JSON del backend (puede estar iniciando o protegido)."
            return None

    def _gemini_direct_text(self, prompt: str, expect_json: bool = False) -> Optional[Any]:
        if not self.gemini_api_key or self.gemini_api_key == "MY_GEMINI_API_KEY":
            return None
        for model in ["gemini-4-hydrogen", "gemini-3.1-flash-lite"]:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={self.gemini_api_key}"
            try:
                resp = requests.post(
                    url,
                    json={"contents": [{"role": "user", "parts": [{"text": prompt}]}]},
                    timeout=30,
                )
                if not resp.ok:
                    continue
                data = resp.json()
                text = (
                    data.get("candidates", [{}])[0]
                    .get("content", {})
                    .get("parts", [{}])[0]
                    .get("text", "")
                )
                if not expect_json:
                    return text
                m = re.search(r"```json\s*([\s\S]*?)\s*```", text) or re.search(r"(\{[\s\S]*\})", text)
                if m:
                    return json.loads(m.group(1))
            except Exception:
                continue
        return None

    def _ensure_wav_bytes(self, raw: bytes, sample_rate: int = 24000) -> bytes:
        if not raw:
            return raw
        if len(raw) >= 4 and raw[:4] == b"RIFF":
            return raw
        num_channels = 1
        bits_per_sample = 16
        byte_rate = sample_rate * num_channels * (bits_per_sample // 8)
        block_align = num_channels * (bits_per_sample // 8)
        data_size = len(raw)
        header = struct.pack(
            "<4sI4s4sIHHIIHH4sI",
            b"RIFF",
            36 + data_size,
            b"WAVE",
            b"fmt ",
            16,
            1,
            num_channels,
            sample_rate,
            byte_rate,
            block_align,
            bits_per_sample,
            b"data",
            data_size,
        )
        return header + raw

    def _gemini_direct_tts(self, texto: str, voice_name: str = "Kore") -> Optional[bytes]:
        if not self.gemini_api_key or self.gemini_api_key == "MY_GEMINI_API_KEY":
            return None
        for model in ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"]:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={self.gemini_api_key}"
            body = {
                "contents": [{"role": "user", "parts": [{"text": texto}]}],
                "generationConfig": {
                    "responseModalities": ["AUDIO"],
                    "speechConfig": {
                        "voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice_name}}
                    },
                },
            }
            try:
                resp = requests.post(url, json=body, timeout=30)
                if not resp.ok:
                    continue
                data = resp.json()
                b64 = (
                    data.get("candidates", [{}])[0]
                    .get("content", {})
                    .get("parts", [{}])[0]
                    .get("inlineData", {})
                    .get("data")
                )
                if b64:
                    return self._ensure_wav_bytes(base64.b64decode(b64))
            except Exception:
                continue
        return None

    def ping(self, app_url: str = "https://basa76-audio-video-ai-studio.streamlit.app/") -> Dict[str, Any]:
        res = self._safe_request(
            "POST",
            "/api/streamlit/ping",
            {"source": "streamlit-autonomous-engine", "appUrl": app_url},
            timeout=6,
        )
        return res if res is not None else {"ok": False, "error": self.last_error}

    def fetch_manifest(self) -> Dict[str, Any]:
        res = self._safe_request("GET", "/api/streamlit/live-manifest", timeout=7)
        if res and isinstance(res, dict):
            res.setdefault("menus", FULL_MENU_ITEMS)
            res.setdefault("genres", WORLD_GENRES)
            return res
        return {
            "version": "2.2.0",
            "stationName": "BASA Radio AI Studio",
            "menus": FULL_MENU_ITEMS,
            "genres": WORLD_GENRES,
            "dualBand": {
                "bandA": {"title": "Estrenos IA en Vivo", "artist": "BASA Auto-DJ", "genre": "Global Mix", "isPlaying": True},
                "bandB": {"title": "Vault Música & Cine 5K", "artist": "Modo Aleatorio 24/7", "genre": "Cine & Hits", "isPlaying": True},
            },
        }

    def fetch_streaming_state(self) -> Dict[str, Any]:
        res = self._safe_request("GET", "/streaming", timeout=7)
        if res is not None:
            return res
        return {
            "status": "AUTÓNOMO" if self.gemini_api_key else "EN ESPERA",
            "stationName": "BASA Radio AI Studio",
            "dualBand": {
                "bandA": {"title": "Banda A · Estrenos IA", "artist": "BASA Studio", "genre": "Global Mix", "isPlaying": True},
                "bandB": {"title": "Banda B · Catálogo Aleatorio", "artist": "BASA Vault 5K", "genre": "Multigénero", "isPlaying": True},
            },
            "autoAiActive": bool(self.gemini_api_key),
            "streamlitConnected": True,
            "totalPlaylistTracks": 0,
        }

    def fetch_playlist(self) -> List[Dict[str, Any]]:
        res = self._safe_request("GET", "/playlist", timeout=7)
        return res if isinstance(res, list) else []

    def fetch_programacion(self) -> List[Dict[str, Any]]:
        res = self._safe_request("GET", "/programacion", timeout=7)
        if isinstance(res, list) and res:
            return res
        return [
            {
                "id": "slot-1",
                "timeRange": "00:00 - 06:00",
                "showTitle": "Madrugada IA Sin Pausa",
                "band": "Dual-Band Simultáneo",
                "genreFocus": "Synthwave · Lo-Fi · Baladas",
                "hostMode": "Locutor IA Automático",
                "active": True,
            },
            {
                "id": "slot-2",
                "timeRange": "06:00 - 12:00",
                "showTitle": "Estrenos Mundiales & Tendencias",
                "band": "Band A · Estrenos",
                "genreFocus": "Pop Urbano · Salsa · Afrobeats",
                "hostMode": "Director Master IA",
                "active": True,
            },
        ]

    def add_track(self, titulo: str, artista: str, genero: str, banda: str, url: str) -> Dict[str, Any]:
        res = self._safe_request(
            "POST",
            "/playlist/agregar",
            {"titulo": titulo, "artista": artista, "genero": genero, "banda": banda, "url": url},
            timeout=10,
        )
        return res if res is not None else {"ok": False, "error": self.last_error or "Guardado localmente en sesión."}

    def generate_locutor(self, texto: str, voice_name: str = "Kore") -> Dict[str, Any]:
        res = self._safe_request("POST", "/locutor", {"texto": texto, "voiceName": voice_name}, timeout=25)
        if res and (res.get("audioBase64") or res.get("url")):
            audio_bytes = None
            if res.get("audioBase64"):
                try:
                    audio_bytes = self._ensure_wav_bytes(base64.b64decode(res["audioBase64"]))
                except Exception:
                    audio_bytes = None
            return {
                "ok": True,
                "source": "backend",
                "url": res.get("url"),
                "audioBytes": audio_bytes,
                "archivo": res.get("archivo", "locucion.wav"),
            }
        wav_bytes = self._gemini_direct_tts(texto, voice_name)
        if wav_bytes:
            return {
                "ok": True,
                "source": "gemini-direct",
                "audioBytes": wav_bytes,
                "archivo": "locucion_ia.wav",
            }
        return {
            "ok": False,
            "error": self.last_error
            or "Configura BACKEND o GEMINI_API_KEY en App settings > Secrets de Streamlit Cloud para activar la voz IA.",
        }

    def run_master_director(self, directive: str, catalog_summary: str = "") -> Dict[str, Any]:
        res = self._safe_request(
            "POST",
            "/api/ai/master-director",
            {"directive": directive, "catalogSummary": catalog_summary},
            timeout=25,
        )
        if res is not None:
            return res
        direct = self._gemini_direct_text(
            f"Actúa como Director Master de BASA Radio Dual-Band. Directriz: {directive}. "
            'Responde solo en JSON: {"strategy": "...", "bandAFocus": "...", "bandBFocus": "...", "liveHostAnnouncement": "..."}',
            expect_json=True,
        )
        return direct or {"error": self.last_error or "Configura GEMINI_API_KEY en Streamlit Secrets."}

    def compose_ai_music(self, prompt: str, genre: str = "", language: str = "Español") -> Dict[str, Any]:
        res = self._safe_request(
            "POST",
            "/api/ai/compose",
            {"prompt": prompt, "genre": genre, "language": language},
            timeout=25,
        )
        if res is not None:
            return res
        direct = self._gemini_direct_text(
            f"Compón una canción original en {language} del género {genre or 'Global'}. Idea: {prompt}. "
            "Devuelve JSON con title, genre, bpm, musicalKey, lyrics, sunoPrompt, socialCaption.",
            expect_json=True,
        )
        return direct or {"error": self.last_error or "Configura GEMINI_API_KEY en Streamlit Secrets."}

    def create_cinema_production(
        self,
        prompt_input: str,
        prod_format: str = "series",
        source_basis: str = "original",
        resolution: str = "5K",
    ) -> Dict[str, Any]:
        res = self._safe_request(
            "POST",
            "/api/ai/create-production",
            {
                "promptInput": prompt_input,
                "format": prod_format,
                "sourceBasis": source_basis,
                "resolution": resolution,
            },
            timeout=45,
        )
        if res is not None:
            return res
        direct = self._gemini_direct_text(
            f"Crea una producción {prod_format} en resolución {resolution} ({source_basis}) basada en: {prompt_input}. "
            "Devuelve JSON con title, genre, logline, synopsis, soundtrackPrompt, scenes.",
            expect_json=True,
        )
        return direct or {"error": self.last_error or "Configura GEMINI_API_KEY en Streamlit Secrets."}

    def run_watchdog(self) -> Dict[str, Any]:
        res = self._safe_request("GET", "/api/system/watchdog", timeout=8)
        if res is not None:
            return res
        local_reports: List[str] = []
        try:
            from dev_console import BasaAutonomousCore
            core = BasaAutonomousCore()
            local_reports = core.self_heal_watchdog()
        except Exception:
            local_reports = []
        return {
            "ok": True,
            "mode": "streamlit-standalone",
            "backendOnline": self.backend_online,
            "geminiConfigured": bool(self.gemini_api_key),
            "watchdogReports": local_reports,
            "timestamp": int(time.time() * 1000),
            "note": self.last_error or "Watchdog local activo.",
        }

    def run_mirror_self_heal(self) -> Dict[str, Any]:
        res = self._safe_request("POST", "/api/system/restore-mirror", {}, timeout=8)
        if res is not None:
            return res
        try:
            from dev_console import BasaAutonomousCore
            core = BasaAutonomousCore()
            core.create_snapshot_backup()
            reports = core.self_heal_watchdog()
            return {"ok": True, "mode": "local-mirror", "reports": reports}
        except Exception as err:
            return {"ok": False, "error": str(err)}

    def fetch_vault_catalog(self) -> List[Dict[str, Any]]:
        res = self._safe_request("GET", "/api/vault/catalog", timeout=8)
        if isinstance(res, list):
            return res
        vault_path = os.path.join("basa_media_vault", "basa_multicloud_catalog.json")
        if os.path.exists(vault_path):
            try:
                with open(vault_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    if isinstance(data, list):
                        return data
            except Exception:
                pass
        return []

    def produce_vault_wav(self, mode: str = "local-synth", focus: str = "") -> Dict[str, Any]:
        res = self._safe_request(
            "POST",
            "/api/vault/produce-now",
            {"mode": mode, "focus": focus or "música global y cine 5K"},
            timeout=25,
        )
        if res is not None:
            return res
        try:
            from dev_console import BasaAutonomousCore
            core = BasaAutonomousCore()
            prod = core.generate_trending_production()
            return {"ok": True, "source": "local-core", "production": prod}
        except Exception as err:
            return {"ok": False, "error": str(err)}

    def run_enterprise_trend(self, focus: str) -> Dict[str, Any]:
        res = self._safe_request(
            "POST",
            "/api/ai/enterprise-trend-creator",
            {"focus": focus, "language": "Español"},
            timeout=35,
        )
        if res is not None:
            return res
        direct = self._gemini_direct_text(
            f"Analiza tendencias globales actuales sobre '{focus}' y devuelve JSON con trendHeadline, marketOpportunity, musicBlueprint, cinemaConcept, distributionHooks, enterpriseUpgrades.",
            expect_json=True,
        )
        return direct or {"error": self.last_error or "Configura GEMINI_API_KEY en Streamlit Secrets."}

    def autonomous_cycle(self, directive: str = "Actualizar radio Dual-Band con tendencia global") -> Dict[str, Any]:
        self.ping()
        decision = self.run_master_director(directive)
        host_script = decision.get("liveHostAnnouncement", "") if isinstance(decision, dict) else ""
        locutor_res: Dict[str, Any] = {}
        if host_script:
            locutor_res = self.generate_locutor(host_script)
        return {
            "timestamp": int(time.time()),
            "decision": decision,
            "locutorOk": bool(locutor_res.get("ok")),
            "audioBytes": locutor_res.get("audioBytes"),
        }

