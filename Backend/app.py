from flask import Flask, request, jsonify
from flask_cors import CORS
import cohere
import numpy as np
import os

app = Flask(__name__)
CORS(app)  # allow calls from FrontEnd

# ========= COHERE CLIENT =========
COHERE_API_KEY = os.getenv("COHERE_API_KEY")
if not COHERE_API_KEY:
    raise RuntimeError("Please set COHERE_API_KEY environment variable")

co = cohere.Client(COHERE_API_KEY)

# ========= SIMPLE IN-MEMORY RECIPE DATA =========
RECIPES = [
    {
        "title": "Spicy Veggie Pasta",
        "ingredients": ["pasta", "tomato sauce", "chili flakes", "garlic", "olive oil"],
        "instructions": [
            "Boil pasta until al dente.",
            "Saute garlic and chili flakes in olive oil.",
            "Add tomato sauce and simmer for 10 minutes.",
            "Toss pasta with the sauce and serve hot."
        ],
        "feedback": "Loved the flavor and spiciness, but could use more veggies."
    },
    {
        "title": "Creamy Mushroom Risotto",
        "ingredients": ["arborio rice", "mushrooms", "vegetable stock", "onion", "parmesan"],
        "instructions": [
            "Saute onions and mushrooms in a pan.",
            "Add rice and toast for 1–2 minutes.",
            "Add warm stock gradually while stirring.",
            "Finish with parmesan and serve creamy."
        ],
        "feedback": "Too heavy and a bit bland, needs more seasoning."
    },
    {
        "title": "Fresh Garden Salad",
        "ingredients": ["lettuce", "tomato", "cucumber", "olive oil", "lemon juice"],
        "instructions": [
            "Chop all vegetables into bite-sized pieces.",
            "Whisk olive oil and lemon juice for dressing.",
            "Toss vegetables with dressing and chill before serving."
        ],
        "feedback": "Very light and refreshing, perfect for summer."
    },
]


# ========= ROUTES =========

@app.route("/generate_recipe", methods=["POST"])
def generate_recipe():
    """Generate a recipe with Cohere based on user constraints."""
    data = request.get_json(force=True)

    vegan = bool(data.get("isVegan", False))
    gluten_free = bool(data.get("isGlutenFree", False))
    dish_name = data.get("dishName", "")
    special_instructions = data.get("specialInstructions", "")

    user_prompt = (
        f"Create a recipe for {dish_name} that is "
        + ("vegan " if vegan else "")
        + ("gluten-free " if gluten_free else "")
        + f"with the following special instructions: {special_instructions}. "
        "Provide the recipe in a structured format with headings: "
        "Title, Ingredients (as a bullet list), and Step-by-step Instructions. "
        "Use a friendly, gentle tone."
    )

    resp = co.chat(message=user_prompt)

    return jsonify({
        "text": getattr(resp, "text", None)
    })


@app.route("/search", methods=["POST"])
def search_recipes():
    """
    Semantic search over RECIPES using Cohere embeddings,
    plus sentiment analysis on stored feedback.
    """
    data = request.get_json(force=True)
    query = data.get("query", "").strip()

    if not query:
        return jsonify({"suggestion": [], "sentiments": []})

    # 1) Build text representation of each recipe
    recipe_texts = [
        f"{r['title']} {' '.join(r['ingredients'])} {' '.join(r['instructions'])}"
        for r in RECIPES
    ]

    # 2) Get embeddings from Cohere
    query_embedding = co.embed(texts=[query]).embeddings[0]
    recipe_embeddings = co.embed(texts=recipe_texts).embeddings

    query_vec = np.array(query_embedding)
    recipe_vecs = np.array(recipe_embeddings)

    # 3) Cosine similarity between query and recipes
    dot_products = np.dot(recipe_vecs, query_vec)
    norms = np.linalg.norm(recipe_vecs, axis=1) * np.linalg.norm(query_vec)
    cosine_similarities = dot_products / norms

    # 4) Sort by similarity (highest first)
    sorted_indices = cosine_similarities.argsort()[::-1]

    filtered_recipes = [
        RECIPES[i] for i in sorted_indices if cosine_similarities[i] > 0
    ]
    top_recipes = filtered_recipes[:1]  # top 1 suggestion

    # 5) Sentiment analysis over feedback
    sentiments = []
    for recipe in top_recipes:
        feedback = recipe.get("feedback", "")
        if not feedback:
            continue

        prompt = (
            'Classify the sentiment of this feedback as positive, negative, or neutral: '
            f'"{feedback}"'
        )

        resp = co.chat(message=prompt)
        sentiment = resp.text.strip().lower()
        message = f"The feedback is {sentiment}."

        sentiments.append({
            "recipe": recipe.get("title", ""),
            "feedback": feedback,
            "sentiment": sentiment,
            "confidence": None,
            "message": message
        })

    return jsonify({
        "suggestion": top_recipes,
        "sentiments": sentiments
    })


@app.route("/chatbot", methods=["POST"])
def chatbot():
    """Simple chatbot endpoint for Chat.html."""
    data = request.get_json(force=True)
    user_message = data.get("message", "").strip()

    if not user_message:
        return jsonify({"reply": "Please type something 🙂"})

    prompt = (
        "You are RecipeAI Assistant. Help the user with recipes, cooking tips, "
        "and ingredient suggestions.\n\nUser: " + user_message
    )

    resp = co.chat(message=prompt)
    return jsonify({"reply": resp.text})


if __name__ == "__main__":
    # Run on localhost:5000
    app.run(host="127.0.0.1", port=5000, debug=True)
