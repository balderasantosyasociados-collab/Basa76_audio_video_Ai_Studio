from fastapi import FastAPI
from pydantic import BaseModel
from gtts import gTTS
import uuid

app = FastAPI()

class Texto(BaseModel):
    texto: str

@app.post("/locutor")
def locutor(data: Texto):
    nombre = f"locucion_{uuid.uuid4()}.mp3"
    tts = gTTS(data.texto, lang="es")
    tts.save(nombre)
    return {"archivo": nombre, "url": f"https://TU_BACKEND_URL/{nombre}"}