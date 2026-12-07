import streamlit as st
import requests
import json

BACKEND = "https://TU_BACKEND.onrender.com"

st.title("🎙️ Panel Radial – Sistema Completo")

# ---------------------------
# LOCUTOR AUTOMÁTICO
# ---------------------------
st.header("Locutor Automático")
texto = st.text_area("Texto para locución")

if st.button("Generar locución"):
    r = requests.post(f"{BACKEND}/locutor", json={"texto": texto})
    st.success("Locución generada")
    st.audio("locucion.mp3")

# ---------------------------
# PLAYLIST
# ---------------------------
st.header("Playlist")

if st.button("Ver playlist"):
    playlist = requests.get(f"{BACKEND}/playlist").json()
    st.json(playlist)

titulo = st.text_input("Título")
artista = st.text_input("Artista")
url = st.text_input("URL del track")

if st.button("Agregar a playlist"):
    data = {"titulo": titulo, "artista": artista, "url": url}
    r = requests.post(f"{BACKEND}/playlist/agregar", json=data)
    st.success("Track agregado")

# ---------------------------
# PROGRAMACIÓN HORARIA
# ---------------------------
st.header("Programación Horaria")

if st.button("Ver programación"):
    prog = requests.get(f"{BACKEND}/programacion").json()
    st.json(prog)

# ---------------------------
# ESTADO DEL STREAMING
# ---------------------------
st.header("Estado del Streaming")

if st.button("Ver estado"):
    estado = requests.get(f"{BACKEND}/streaming").json()
    st.json(estado)