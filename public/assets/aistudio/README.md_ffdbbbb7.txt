# Sistema Radial Digital – Backend + Panel

## 1. Instalar dependencias
pip install -r requirements.txt

## 2. Ejecutar backend
uvicorn backend:app --host 0.0.0.0 --port 8000

## 3. Ejecutar panel Streamlit
streamlit run app.py

## 4. Publicar GRATIS

### Backend en Render
- Crear Web Service
- Start command:
uvicorn backend:app --host 0.0.0.0 --port 10000

### Panel en Streamlit Cloud
- Subir a GitHub
- Seleccionar app.py
- Configurar variable:
BACKEND="https://tu-backend.onrender.com"