"""
API Flask — Servicio de Machine Learning para ImprimePe.
Puerto: 5000

Endpoints:
  POST /predict      → Predice horas de producción
  GET  /metrics      → Métricas del modelo entrenado
  GET  /health       → Estado del servicio
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import pickle
import json
import numpy as np
import os

app = Flask(__name__)
CORS(app)   # Permite peticiones desde Next.js (localhost:3001)

# ── Cargar modelo al iniciar ─────────────────────────────────────────────────
MODEL_PATH   = os.path.join(os.path.dirname(__file__), 'model.pkl')
METRICS_PATH = os.path.join(os.path.dirname(__file__), 'model_metrics.json')

try:
    with open(MODEL_PATH, 'rb') as f:
        bundle = pickle.load(f)
    model        = bundle['model']
    encoders     = bundle['encoders']
    feature_cols = bundle['feature_cols']
    print("[ML] Modelo cargado correctamente.")
except FileNotFoundError:
    model = None
    print("[ML] ERROR: model.pkl no encontrado. Ejecuta train_model.py primero.")

try:
    with open(METRICS_PATH) as f:
        model_metrics = json.load(f)
except FileNotFoundError:
    model_metrics = {}


def safe_encode(encoder, value, default=0):
    """Encode a value; return default if unseen label."""
    try:
        return int(encoder.transform([value])[0])
    except ValueError:
        return default


# ── POST /predict ────────────────────────────────────────────────────────────
@app.route('/predict', methods=['POST'])
def predict():
    if model is None:
        return jsonify({'error': 'Modelo no disponible. Ejecuta train_model.py'}), 503

    data = request.get_json()
    if not data:
        return jsonify({'error': 'Body JSON requerido'}), 400

    # Leer y validar campos
    print_type = data.get('printType', 'digital')
    priority   = data.get('priority',  'normal')
    paper_type = data.get('paperType', 'none')
    finishing  = data.get('finishing', 'none')
    quantity   = float(data.get('quantity',  100))
    width_cm   = float(data.get('widthCm',   21))
    height_cm  = float(data.get('heightCm',  29.7))
    area_m2    = (width_cm * height_cm) / 10000

    features = np.array([[
        safe_encode(encoders['print_type'],  print_type),
        safe_encode(encoders['priority'],    priority),
        safe_encode(encoders['paper_type'],  paper_type),
        safe_encode(encoders['finishing'],   finishing),
        quantity,
        width_cm,
        height_cm,
        area_m2
    ]])

    predicted_hours = float(model.predict(features)[0])
    predicted_hours = max(0.5, round(predicted_hours, 1))

    # Calcular días hábiles (8h de trabajo por día)
    working_days = max(1, int(np.ceil(predicted_hours / 8)))

    # Confianza aproximada basada en R² del modelo
    confidence = min(99, max(60, int(model_metrics.get('r2_pct', 85))))

    return jsonify({
        'success':        True,
        'estimatedHours': predicted_hours,
        'workingDays':    working_days,
        'confidence':     confidence,
        'breakdown': {
            'printType': print_type,
            'priority':  priority,
            'quantity':  int(quantity),
            'areaSqm':   round(area_m2, 2)
        }
    })


# ── GET /metrics ─────────────────────────────────────────────────────────────
@app.route('/metrics', methods=['GET'])
def metrics():
    if not model_metrics:
        return jsonify({'error': 'Métricas no disponibles'}), 503
    return jsonify({'success': True, 'data': model_metrics})


# ── GET /health ───────────────────────────────────────────────────────────────
@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'status':      'ok' if model is not None else 'degraded',
        'modelLoaded': model is not None,
        'service':     'ImprimePe ML Service'
    })


if __name__ == '__main__':
    print("[ML] Iniciando servidor en http://localhost:5000")
    app.run(port=5000, debug=False)
