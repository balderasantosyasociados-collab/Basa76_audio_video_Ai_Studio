
import json
from pathlib import Path
from datetime import datetime

PROJECT = {
    "title": "EL LAPIZ DE CAL",
    "genre": "Drama Biografico / Inspiracional",
    "resolution": "5120x2880",
    "aspect_ratio": "16:9",
    "language": "Espanol dominicano",
    "visual_style": (
        "Cinematic realism, Dominican Republic, "
        "natural skin texture, dramatic lighting, "
        "emotional storytelling, film color grading"
    ),
    "soundtrack": (
        "Orquesta cinematografica dominicana, "
        "percusion organica, violonchelos, violines "
        "y piano epico esperanzador."
    ),
    "scenes": [
        {
            "number": 1,
            "title": "El peso del ladrillo",
            "setting": "Cementerio de Matuan - Dia",
            "description": (
                "Pedro, 12 anos, carga ladrillos "
                "bajo el intenso sol dominicano. "
                "Trabaja en la construccion de bovedas. "
                "El polvo, el sudor y el silencio "
                "representan el peso de su realidad."
            ),
            "emotion": "Impacto y conflicto",
            "camera": "Wide shot, close-up, slow dolly",
            "lighting": "Hard tropical sunlight",
            "sound": "Cincel, viento y ambiente natural"
        },
        {
            "number": 2,
            "title": "La voz de Masu",
            "setting": "Cocina de Masu - Noche",
            "description": (
                "Maria de Jesus cuida las manos "
                "lastimadas de Pedro. Una bombilla "
                "calida ilumina la escena. Le recuerda "
                "que su mente esta destinada a estudiar."
            ),
            "emotion": "Amor y esperanza",
            "camera": "Intimate close-up, slow movement",
            "lighting": "Warm tungsten lighting",
            "sound": "Ambiente domestico y piano suave"
        },
        {
            "number": 3,
            "title": "El lapiz pesa mas que el pico",
            "setting": "Habitacion de Pedro - Madrugada",
            "description": (
                "Pedro estudia con un lapiz mientras "
                "se alternan imagenes de Mayor trabajando "
                "en construccion. El esfuerzo fisico "
                "contrasta con la disciplina intelectual."
            ),
            "emotion": "Sacrificio y determinacion",
            "camera": "Cross cutting, macro close-ups",
            "lighting": "Low key cinematic lighting",
            "sound": "Percusion organica y cuerdas"
        },
        {
            "number": 4,
            "title": "La transformacion",
            "setting": "Oficina de Auditoria - Presente",
            "description": (
                "Pedro adulto analiza documentos "
                "financieros y dirige una conferencia. "
                "Sus manos ahora sostienen un boligrafo. "
                "La transicion conecta el ladrillo "
                "con el conocimiento."
            ),
            "emotion": "Realizacion y autoridad",
            "camera": "Tracking shot, close-up, wide shot",
            "lighting": "Modern cinematic office lighting",
            "sound": "Cuerdas ascendentes y piano"
        },
        {
            "number": 5,
            "title": "El destino es decision",
            "setting": "Fundacion Hermandad Los Baldera",
            "description": (
                "Pedro comparte su experiencia con "
                "jovenes. Se arremanga la camisa y "
                "mira hacia un horizonte abierto. "
                "La historia se transforma en legado."
            ),
            "emotion": "Inspiracion y trascendencia",
            "camera": "Medium shot, crane up, wide ending",
            "lighting": "Golden hour",
            "sound": "Piano epico y orquesta completa"
        }
    ]
}


def cinematic_prompt(scene):
    return f"""
PROJECT: {PROJECT['title']}
SCENE: {scene['number']} - {scene['title']}

SETTING: {scene['setting']}

VISUAL DESCRIPTION:
{scene['description']}

CINEMATOGRAPHY:
{scene['camera']}

LIGHTING:
{scene['lighting']}

EMOTIONAL DIRECTION:
{scene['emotion']}

SOUND DESIGN:
{scene['sound']}

GLOBAL STYLE:
{PROJECT['visual_style']}

OUTPUT:
5K, 5120x2880, 16:9,
cinematic realism, professional film quality.

CONTINUITY:
Maintain consistent characters, wardrobe,
facial features, age and visual identity.

AVOID:
Distorted hands, inconsistent faces,
unrealistic anatomy, artificial expressions,
unwanted text and watermarks.
"""


def create_project():
    root = Path("LAPIZ_DE_CAL_AI")

    folders = [
        "01_GUION",
        "02_PROMPTS",
        "03_STORYBOARD",
        "04_AUDIO",
        "05_VIDEO",
        "06_EXPORT"
    ]

    root.mkdir(exist_ok=True)

    for folder in folders:
        (root / folder).mkdir(exist_ok=True)

    # Save project metadata
    metadata = {
        **PROJECT,
        "created": datetime.now().isoformat()
    }

    (root / "project.json").write_text(
        json.dumps(metadata, ensure_ascii=False, indent=4),
        encoding="utf-8"
    )

    # Generate prompts for every scene
    for scene in PROJECT["scenes"]:
        filename = (
            f"ESCENA_{scene['number']}_"
            f"{scene['title'].replace(' ', '_')}.txt"
        )

        prompt = cinematic_prompt(scene)

        (root / "02_PROMPTS" / filename).write_text(
            prompt,
            encoding="utf-8"
        )

    # Generate production screenplay outline
    screenplay = []

    screenplay.append(PROJECT["title"])
    screenplay.append("=" * 50)
    screenplay.append(PROJECT["genre"])
    screenplay.append("Resolucion: " + PROJECT["resolution"])

    for scene in PROJECT["scenes"]:
        screenplay.extend([
            "",
            f"ESCENA {scene['number']}: {scene['title']}",
            f"LUGAR: {scene['setting']}",
            "",
            scene["description"],
            "",
            "EMOCION: " + scene["emotion"],
            "-" * 40
        ])

    (root / "01_GUION" / "estructura_guion.txt").write_text(
        "\n".join(screenplay),
        encoding="utf-8"
    )

    # Soundtrack prompt
    (root / "04_AUDIO" / "soundtrack_prompt.txt").write_text(
        PROJECT["soundtrack"],
        encoding="utf-8"
    )

    print("\nPROYECTO GENERADO")
    print("=" * 40)
    print("Titulo:", PROJECT["title"])
    print("Resolucion:", PROJECT["resolution"])
    print("Escenas:", len(PROJECT["scenes"]))
    print("Directorio:", root.resolve())
    print("Estado: Material de produccion preparado")


if __name__ == "__main__":
    create_project()
