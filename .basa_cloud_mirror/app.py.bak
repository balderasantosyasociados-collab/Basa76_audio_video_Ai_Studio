import json
import os
import sys
import time
import streamlit as st
import streamlit.components.v1 as components

_ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
for _cand in [os.path.dirname(__file__), _ROOT_DIR]:
    if _cand and _cand not in sys.path:
        sys.path.insert(0, _cand)

try:
    from basa_ai_engine import BasaAutonomousEngine, FULL_MENU_ITEMS, WORLD_GENRES
except ImportError:
    BasaAutonomousEngine = None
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
    WORLD_GENRES = ["Reggaetón Melódico", "Salsa Brava", "Pop Urbano / Global", "Afrobeats", "Synthwave Nocturno"]

DEFAULT_BACKEND = "https://ais-pre-zdpzb5ujkvcbvfp2pcptic-736985248324.us-west2.run.app"


def _read_secret(name: str, default: str = "") -> str:
    try:
        val = st.secrets.get(name, "")
        if val:
            return str(val).strip()
    except Exception:
        pass
    return os.getenv(name, default).strip()


st.set_page_config(
    page_title="BASA Radio — Emisora Online & Estudio IA 5K",
    page_icon="🎙️",
    layout="wide",
    initial_sidebar_state="expanded",
)

BACKEND = (_read_secret("BACKEND", DEFAULT_BACKEND)).rstrip("/")
if not BACKEND or "TU_BACKEND" in BACKEND:
    BACKEND = DEFAULT_BACKEND
GEMINI_KEY = _read_secret("GEMINI_API_KEY", "")

# Tema idéntico al Estudio BASA Radio en AI Studio (#0B0E14 / #0F131C / #121722)
st.markdown(
    """
    <style>
      .stApp, [data-testid="stAppViewContainer"] {
        background-color: #0B0E14 !important;
        color: #F4F6F9 !important;
      }
      [data-testid="stSidebar"] {
        background-color: #0F131C !important;
        border-right: 1px solid rgba(255,255,255,0.08);
      }
      [data-testid="stHeader"] {
        background-color: #0B0E14 !important;
      }
      .basa-hero {
        background: linear-gradient(135deg, #161B28 0%, #0F131C 55%, #1E1320 100%);
        border: 1px solid rgba(255,255,255,0.10);
        border-radius: 14px;
        padding: 22px 24px;
        margin-bottom: 18px;
      }
      .basa-card {
        background-color: #121722;
        border: 1px solid rgba(255,255,255,0.10);
        border-radius: 12px;
        padding: 18px;
        margin-bottom: 14px;
      }
      .basa-kicker {
        font-size: 11px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #F59E0B;
        font-weight: 700;
        margin-bottom: 4px;
      }
      .stButton > button, .stDownloadButton > button {
        background-color: #E11D48 !important;
        color: #FFFFFF !important;
        border: none !important;
        border-radius: 8px !important;
        font-weight: 600 !important;
      }
      .stTextInput input, .stTextArea textarea, .stSelectbox div[data-baseweb="select"] {
        background-color: #0B0E14 !important;
        color: #F4F6F9 !important;
        border-color: rgba(255,255,255,0.14) !important;
      }
      h1, h2, h3, h4, p, label, span {
        color: #F4F6F9;
      }
    </style>
    """,
    unsafe_allow_html=True,
)

if BasaAutonomousEngine is None:
    st.error("Falta basa_ai_engine.py junto a app.py en el repositorio.")
    st.stop()

engine = BasaAutonomousEngine(backend_url=BACKEND, gemini_api_key=GEMINI_KEY)
engine.ping()
manifest = engine.fetch_manifest()
estado = engine.fetch_streaming_state()

MENU_ITEMS = manifest.get("menus") or FULL_MENU_ITEMS
for required_item in FULL_MENU_ITEMS:
    if required_item not in MENU_ITEMS:
        MENU_ITEMS.append(required_item)
GENRES = manifest.get("genres") or WORLD_GENRES

with st.sidebar:
    st.markdown(f"## 🎙️ {manifest.get('stationName', 'BASA Radio')}")
    st.caption("Emisora Dual-Band · Estudio IA 5K")
    view_mode = st.radio(
        "Modo de Operación",
        ["Consola Completa Streamlit + IA", "Espejo Directo AI Studio (Web)"],
        index=0,
    )
    auto_refresh = st.checkbox("Auto-Sincronización cada 15s", value=False)
    st.divider()
    active_menu = st.radio("Menú del Estudio", MENU_ITEMS, index=0)
    st.divider()
    if st.button("⚡ Ejecutar Ciclo Autónomo IA"):
        with st.spinner("Ejecutando Director Master IA y Locución..."):
            res = engine.autonomous_cycle()
            st.session_state["last_auto_cycle"] = res
            st.success("Ciclo IA completado")
    st.markdown(f"[Abrir Estudio Web Completo ↗]({BACKEND})")
    st.markdown(f"[Modo Auto / TV / Móvil (?listen=1) ↗]({BACKEND}/?listen=1)")

st.markdown(
    f"""
    <div class="basa-hero">
      <div class="basa-kicker">TRANSMISIÓN DUAL-BAND EN VIVO · SUITE ENTERPRISE IA 5K</div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;">
        <div>
          <h1 style="margin:0;font-size:28px;font-weight:800;color:#FFFFFF;">
            {manifest.get('stationName', 'BASA Radio AI Studio')} — {active_menu}
          </h1>
          <p style="margin:6px 0 0 0;font-size:13px;color:#94A3B8;">
            Producción musical mundial, cine y series 5K, locución IA en español, auto-reparación cada 5s y red multi-nube online.
          </p>
        </div>
        <div style="display:flex;gap:10px;align-items:center;">
          <span style="background:#0B0E14;border:1px solid rgba(16,185,129,0.45);color:#34D399;padding:6px 12px;border-radius:8px;font-size:12px;font-family:monospace;">
            BACKEND: {"ONLINE" if engine.backend_online else ("IA DIRECTA" if GEMINI_KEY else "STANDBY")}
          </span>
        </div>
      </div>
    </div>
    """,
    unsafe_allow_html=True,
)

if engine.last_error and not engine.backend_online and not GEMINI_KEY:
    st.info(
        f"Modo local de Streamlit activo ({engine.last_error}). "
        "Agrega BACKEND o GEMINI_API_KEY en App settings > Secrets para enlazar el audio y la IA en la nube."
    )

if view_mode == "Espejo Directo AI Studio (Web)":
    components.iframe(BACKEND, height=880, scrolling=True)
else:
    dual = estado.get("dualBand", {})
    band_a = dual.get("bandA", {})
    band_b = dual.get("bandB", {})

    c1, c2, c3 = st.columns(3)
    with c1:
        st.markdown('<div class="basa-card">', unsafe_allow_html=True)
        st.markdown('<div class="basa-kicker">BANDA A · ESTRENOS EN VIVO</div>', unsafe_allow_html=True)
        st.subheader(band_a.get("title", "Estrenos IA en Vivo"))
        st.caption(f"{band_a.get('artist', 'BASA Auto-DJ')} · {band_a.get('genre', 'Global Mix')}")
        st.markdown("</div>", unsafe_allow_html=True)
    with c2:
        st.markdown('<div class="basa-card">', unsafe_allow_html=True)
        st.markdown('<div class="basa-kicker">BANDA B · ARCHIVO ALEATORIO 24/7</div>', unsafe_allow_html=True)
        st.subheader(band_b.get("title", "Catálogo Temas y Cine 5K"))
        st.caption(f"{band_b.get('artist', 'BASA Vault')} · {band_b.get('genre', 'Aleatorio')}")
        st.markdown("</div>", unsafe_allow_html=True)
    with c3:
        st.markdown('<div class="basa-card">', unsafe_allow_html=True)
        st.markdown('<div class="basa-kicker">MOTOR IA & MULTI-NUBE</div>', unsafe_allow_html=True)
        st.subheader("Operación Autónoma 100%")
        st.caption(f"Pistas en línea: {estado.get('totalPlaylistTracks', 0)} · Motor Gemini {'Activo' if GEMINI_KEY or engine.backend_online else 'Configurar Secrets'}")
        st.markdown("</div>", unsafe_allow_html=True)

    if active_menu == "Estudio en Vivo":
        col_left, col_right = st.columns([3, 2])
        with col_left:
            st.subheader("🎙️ Locutor Automático IA en Vivo")
            texto = st.text_area(
                "Texto para locución",
                "Gracias por tu compañía. Soy Licenciado Pedro Baldera quien te acompaña en BASA Radio para alegrar tu día.",
                height=110,
            )
            voz = st.selectbox("Voz del Locutor IA", ["Kore", "Charon", "Puck", "Fenrir", "Zephyr"], index=0)
            if st.button("Generar y Emitir Locución IA"):
                with st.spinner("Sintetizando voz de estudio..."):
                    res = engine.generate_locutor(texto, voz)
                    if res.get("ok"):
                        st.success(f"Locución generada correctamente ({res.get('source')}).")
                        if res.get("audioBytes"):
                            st.audio(res["audioBytes"], format="audio/wav")
                        elif res.get("url"):
                            st.audio(f"{BACKEND}{res['url']}")
                    else:
                        st.warning(res.get("error", "No se pudo generar el audio de locución."))
        with col_right:
            st.subheader("🎛️ Control Rápido Dual-Band")
            st.write("Sincroniza mensajes en vivo, alterna entre Banda A (Estrenos) y Banda B (Archivo Aleatorio) y revisa la transmisión global.")
            if st.button("Actualizar Estado del Streaming"):
                st.json(engine.fetch_streaming_state())

    elif active_menu == "IA Musical Autónoma":
        st.subheader("🎵 Compositor Musical IA Multigénero")
        prompt = st.text_area("Describe el tema, historia o tendencia", "Una canción vibrante sobre transformar sueños en realidad desde cero.")
        genero = st.selectbox("Género Musical Mundial", GENRES)
        idioma = st.selectbox("Idioma", ["Español", "Inglés", "Bilingüe ES/EN", "Portugués", "Francés"])
        if st.button("Componer Letra y Blueprint Musical IA"):
            with st.spinner("Componiendo canción completa..."):
                st.json(engine.compose_ai_music(prompt, genero, idioma))

    elif active_menu in ["Crear Espacio", "BASA-Estreno 5K", "Cine y Series 5K HD"]:
        st.subheader("🎬 Estudio de Cine, Series, Videos, Muñequitos y Música 5K")
        preset_choice = st.selectbox(
            "Plantilla / Historia Modelo",
            [
                "Personalizado",
                "Historia Completa de Pedro Aníbal Baldera y Los Baldera (10 Capítulos)",
                "Serie Muñequito Animado 2D (Guía Disney/Pixar)",
                "El Lápiz de Cal (Película 5 Actos)",
            ],
        )
        default_idea = "Historia de superación de albañil a orador e instructor financiero."
        default_format = "movie"
        if "Historia Completa" in preset_choice:
            default_idea = (
                "Historia real en 10 capítulos de Pedro Aníbal Baldera: infancia con Tía Julia, Pimentel y el tren, "
                "ladrillos en Matuán, consejos de Masú, contraste de trabajo con Mayor, formación contable y auditoría, "
                "matrimonio con Wilfrida D. Santos del Orbe y sus hijos Jhonelfri Aníbal y Wilfrianny María, "
                "Pandemia 2020, Tania Báez, Asistente Virtual, CICACEP México con Dra. Anayd Urbán y Speakers 2020."
            )
            default_format = "series"
        elif "Muñequito" in preset_choice:
            default_idea = (
                "Serie animada en estilo Muñequito 2D guía para futuras historias, canciones y videos: "
                "Pedrito y su Lápiz de Cal junto al tren de Pimentel y el hogar Baldera Santos."
            )
            default_format = "series"
        elif "Lápiz de Cal" in preset_choice:
            default_idea = (
                "EL LAPIZ DE CAL: De cargar ladrillos a los 12 años en el Cementerio de Matuán con el consejo de Masú "
                "hasta Auditoría, Speakers 2020 y la Fundación Hermandad Los Baldera."
            )
        idea = st.text_area("Escribe tu idea, historia o guion", default_idea)
        formato = st.selectbox("Formato", ["movie", "series", "video", "music"], index=1 if default_format == "series" else 0)
        origen = st.selectbox("Base Narrativa", ["real_history", "original", "myth"])
        if st.button("Producir Obra 5K con IA"):
            with st.spinner("Generando guion, escenas 5K y banda sonora..."):
                st.json(engine.create_cinema_production(idea, formato, origen, "5K"))

    elif active_menu == "Control Master & Streamlit":
        st.subheader("🧠 Director Master IA & Sincronización Streamlit")
        directiva = st.text_input("Directriz global para toda la emisora", "Priorizar estrenos en Banda A y alternar clásicos y cine 5K en Banda B.")
        if st.button("Ejecutar Dirección Master IA"):
            with st.spinner("Analizando catálogo y estrategia..."):
                st.json(engine.run_master_director(directiva))

    elif active_menu == "Auto-Reparación IA 5s":
        st.subheader("🛡️ Motor Autónomo de Vigilancia, Espejo y Auto-Reparación <5s")
        c_w1, c_w2 = st.columns(2)
        with c_w1:
            if st.button("Ejecutar Auditoría Watchdog Ahora"):
                st.json(engine.run_watchdog())
        with c_w2:
            if st.button("Sincronizar Espejo & Auto-Sanar (<5s)"):
                st.json(engine.run_mirror_self_heal())

    elif active_menu == "Suite DevOps & Nube":
        st.subheader("☁️ Red Multi-Nube Gratuita, Bóveda WAV y Tendencias Enterprise")
        focus = st.text_input("Nicho de tendencia global", "tendencias virales de música global y cine 5K")
        c_d1, c_d2 = st.columns(2)
        with c_d1:
            if st.button("Analizar Tendencias Enterprise y Crear Paquete"):
                with st.spinner("Investigando tendencias..."):
                    st.json(engine.run_enterprise_trend(focus))
        with c_d2:
            if st.button("Sintetizar Pista WAV en Bóveda"):
                with st.spinner("Generando WAV estéreo en bóveda..."):
                    st.json(engine.produce_vault_wav("local-synth", focus))
        st.markdown("**Stream Directo Bóveda WAV & Catálogo Universal**")
        st.audio(f"{BACKEND}/api/vault/listen")
        vault_items = engine.fetch_vault_catalog()
        if vault_items:
            st.dataframe(vault_items[:10])
        payload = json.dumps({"stationName": manifest.get("stationName"), "playlist": engine.fetch_playlist(), "programacion": engine.fetch_programacion(), "vault": vault_items[:20]}, indent=2, ensure_ascii=False)
        st.download_button("Descargar Respaldo Multi-Nube (.JSON)", data=payload, file_name="basa_streamlit_backup.json", mime="application/json")

    elif active_menu in ["Mi Música", "Programas y Listas", "Emisoras Online", "Ecualizador y Ajustes"]:
        st.subheader(f"📻 {active_menu}")
        with st.form("add_track_form"):
            titulo = st.text_input("Título del tema")
            artista = st.text_input("Artista", "BASA AI")
            genero = st.text_input("Género", "Global Mix")
            banda = st.selectbox("Emisora Destino", ["A", "B"])
            url = st.text_input("URL del audio / stream", f"{BACKEND}/api/radio/state")
            if st.form_submit_button("Agregar a Emisora Online"):
                if titulo.strip():
                    res = engine.add_track(titulo.strip(), artista.strip(), genero.strip(), banda, url.strip())
                    st.success("Solicitud procesada")
                    st.json(res)
                else:
                    st.warning("Escribe un título antes de guardar.")
        c_pl, c_pr = st.columns(2)
        with c_pl:
            st.markdown("**Playlist en Vivo**")
            pl = engine.fetch_playlist()
            st.dataframe(pl if pl else [{"info": "Sin pistas remotas aún"}])
        with c_pr:
            st.markdown("**Programación Horaria 24/7**")
            st.json(engine.fetch_programacion())

if auto_refresh:
    time.sleep(15)
    st.rerun()
