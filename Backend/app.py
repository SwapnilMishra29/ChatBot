import re
import os
from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
from google.generativeai import GenerativeModel, configure

load_dotenv()

app = Flask(__name__)
CORS(app, resources={r"/chat": {"origins": "*"}})

# Load key from .env
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

if not GEMINI_API_KEY:
    raise ValueError("❌ GEMINI_API_KEY is missing in .env file")

configure(api_key=GEMINI_API_KEY)


def clean_output(text):
    if not text:
        return ""
    text = re.sub(r"\*\*(.*?)\*\*", r"\1", text)
    text = re.sub(r"//", "", text)
    text = re.sub(r"[*`_]{2,}", "", text)
    return text.strip()


blocked_words = ["sex", "fuck", "bitch", "nude", "xxx", "adult"]


@app.post("/chat")
def chat():
    try:
        data = request.get_json()
        prompt = data.get("prompt", "")
        model_name = data.get("model", "gemini-2.0-flash")

        if not prompt:
            return jsonify({"error": "Prompt is required"}), 400

        # Bad word filter
        if any(w in prompt.lower() for w in blocked_words):
            return jsonify({"reply": "Inappropriate words are not allowed."}), 200

        english_prompt = (
            "Always respond only in English. Keep answer clean and structured.\n\n"
            f"User Prompt: {prompt}"
        )

        model = GenerativeModel(model_name)
        response = model.generate_content(english_prompt)
        reply = clean_output(response.text)

        return jsonify({"reply": reply}), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(port=5000, debug=True)
