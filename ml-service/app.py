"""
API Flask — Servicio de Machine Learning para ImprimePe.
Puerto: 5000

Endpoints:
  POST /predict           → Predice horas de producción (Caso 1)
  GET  /metrics           → Métricas del modelo Caso 1
  POST /predict-priority  → Clasifica prioridad de producción (Caso 2)
  GET  /metrics-case2     → Métricas del modelo Caso 2
  POST /predict-waste     → Predice riesgo de merma (Caso 3)
  GET  /metrics-case3     → Métricas del modelo Caso 3
  GET  /health            → Estado del servicio
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import pickle
import json
import numpy as np
import os

app = Flask(__name__)
CORS(app)

# ── Cargar modelos al iniciar ─────────────────────────────────────────────────
BASE = os.path.dirname(__file__)

# Caso 1 — Producción
try:
    with open(os.path.join(BASE, 'model.pkl'), 'rb') as f:
        b1 = pickle.load(f)
    model1        = b1['model']
    encoders1     = b1['encoders']
    feature_cols1 = b1['feature_cols']
    print("[ML] Caso 1: modelo cargado.")
except FileNotFoundError:
    model1 = None
    print("[ML] Caso 1: model.pkl no encontrado.")

# Caso 2 — Prioridad
try:
    with open(os.path.join(BASE, 'model_case2.pkl'), 'rb') as f:
        b2 = pickle.load(f)
    model2        = b2['model']
    encoders2     = b2['encoders']
    feature_cols2 = b2['feature_cols']
    classes2      = b2['classes']
    scaler2       = b2['scaler']
    algo2         = b2['algorithm']
    print(f"[ML] Caso 2: modelo cargado ({algo2}).")
except FileNotFoundError:
    model2 = None
    print("[ML] Caso 2: model_case2.pkl no encontrado.")

# Caso 3 — Merma
try:
    with open(os.path.join(BASE, 'model_case3.pkl'), 'rb') as f:
        b3 = pickle.load(f)
    model3        = b3['model']
    encoders3     = b3['encoders']
    feature_cols3 = b3['feature_cols']
    classes3      = b3['classes']
    scaler3       = b3['scaler']
    algo3         = b3['algorithm']
    print(f"[ML] Caso 3: modelo cargado ({algo3}).")
except FileNotFoundError:
    model3 = None
    print("[ML] Caso 3: model_case3.pkl no encontrado.")

# ── Métricas ──
def load_metrics(path):
    try:
        with open(path) as f:
            return json.load(f)
    except FileNotFoundError:
        return {}

metrics1 = load_metrics(os.path.join(BASE, 'model_metrics.json'))
metrics2 = load_metrics(os.path.join(BASE, 'model_case2_metrics.json'))
metrics3 = load_metrics(os.path.join(BASE, 'model_case3_metrics.json'))


# ── Helpers ──
def safe_encode(encoder, value, default=0):
    try:
        return int(encoder.transform([value])[0])
    except ValueError:
        return default


# ── POST /predict — Caso 1 ────────────────────────────────────────────────────
@app.route('/predict', methods=['POST'])
def predict():
    if model1 is None:
        return jsonify({'error': 'Modelo no disponible.'}), 503

    data = request.get_json()
    if not data:
        return jsonify({'error': 'Body JSON requerido'}), 400

    print_type = data.get('printType', 'digital')
    priority   = data.get('priority',  'normal')
    paper_type = data.get('paperType', 'none')
    finishing  = data.get('finishing', 'none')
    quantity   = float(data.get('quantity',  100))
    width_cm   = float(data.get('widthCm',   21))
    height_cm  = float(data.get('heightCm',  29.7))
    area_m2    = (width_cm * height_cm) / 10000

    features = np.array([[
        safe_encode(encoders1['print_type'],  print_type),
        safe_encode(encoders1['priority'],    priority),
        safe_encode(encoders1['paper_type'],  paper_type),
        safe_encode(encoders1['finishing'],   finishing),
        quantity,
        width_cm,
        height_cm,
        area_m2
    ]])

    predicted_hours = float(model1.predict(features)[0])
    predicted_hours = max(0.5, round(predicted_hours, 1))
    working_days = max(1, int(np.ceil(predicted_hours / 8)))
    confidence = min(99, max(60, int(metrics1.get('r2_pct', 85))))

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


# ── POST /predict-priority — Caso 2 ───────────────────────────────────────────
@app.route('/predict-priority', methods=['POST'])
def predict_priority():
    if model2 is None:
        return jsonify({'error': 'Modelo de prioridad no disponible.'}), 503

    data = request.get_json()
    if not data:
        return jsonify({'error': 'Body JSON requerido'}), 400

    # Input: cantidad_unidades, tipo_trabajo, tipo_material, maquina_utilizada,
    #        tiempo_total_h, fecha_prometida
    try:
        cantidad = float(data.get('cantidad_unidades', 100))
        tipo_tr  = data.get('tipo_trabajo', 'flyer')
        tipo_mat = data.get('tipo_material', 'bond_80')
        maquina  = data.get('maquina_utilizada', 'DIG-01')
        tiempo_h = float(data.get('tiempo_total_h', 1))
        fecha    = data.get('fecha_prometida', '')

        # fecha_prometida → dias_restantes
        from datetime import datetime
        hoy = datetime.now()
        if fecha:
            dias_rest = (datetime.strptime(fecha, '%Y-%m-%d') - hoy).days
        else:
            dias_rest = 30

        features = np.array([[
            cantidad,
            safe_encode(encoders2['tipo_trabajo'],  tipo_tr),
            safe_encode(encoders2['tipo_material'], tipo_mat),
            safe_encode(encoders2['maquina_utilizada'], maquina),
            tiempo_h,
            dias_rest
        ]])

        # Escalar si el modelo es Regresión Logística
        if algo2 == 'Regresión Logística':
            features = scaler2.transform(features)

        pred_class = int(model2.predict(features)[0])
        probas = model2.predict_proba(features)[0].tolist()

        return jsonify({
            'success':        True,
            'prioridad':      classes2[pred_class],
            'confianza':      round(max(probas) * 100, 1),
            'probabilidades': {cls: round(p * 100, 1) for cls, p in zip(classes2, probas)},
            'algoritmo':      algo2
        })
    except Exception as e:
        return jsonify({'error': f'Error en predicción: {str(e)}'}), 400


# ── POST /predict-waste — Caso 3 ──────────────────────────────────────────────
@app.route('/predict-waste', methods=['POST'])
def predict_waste():
    if model3 is None:
        return jsonify({'error': 'Modelo de merma no disponible.'}), 503

    data = request.get_json()
    if not data:
        return jsonify({'error': 'Body JSON requerido'}), 400

    try:
        tipo_ins = data.get('tipo_insumo', 'papel_bond')
        cant_plan = float(data.get('cantidad_planificada', 100))
        cant_util = float(data.get('cantidad_utilizada', 110))
        tipo_tr   = data.get('tipo_trabajo', 'flyer')
        tipo_mat  = data.get('tipo_material', 'bond_80')
        maquina   = data.get('maquina_utilizada', 'DIG-01')
        operario  = data.get('operario_asignado', 'OP-001')

        diff_pct = max(0, min(2, (cant_util - cant_plan) / cant_plan))

        features = np.array([[
            safe_encode(encoders3['tipo_insumo'],       tipo_ins),
            cant_plan,
            cant_util,
            safe_encode(encoders3['tipo_trabajo'],       tipo_tr),
            safe_encode(encoders3['tipo_material'],      tipo_mat),
            safe_encode(encoders3['maquina_utilizada'],  maquina),
            safe_encode(encoders3['operario_asignado'],  operario),
            diff_pct
        ]])

        if algo3 == 'Regresión Logística':
            features = scaler3.transform(features)

        pred_class = int(model3.predict(features)[0])
        probas = model3.predict_proba(features)[0].tolist()

        return jsonify({
            'success':        True,
            'riesgo_merma':   classes3[pred_class],
            'confianza':      round(max(probas) * 100, 1),
            'probabilidades': {cls: round(p * 100, 1) for cls, p in zip(classes3, probas)},
            'algoritmo':      algo3
        })
    except Exception as e:
        return jsonify({'error': f'Error en predicción: {str(e)}'}), 400


# ── GET /metrics ──────────────────────────────────────────────────────────────
@app.route('/metrics', methods=['GET'])
def metrics():
    if not metrics1:
        return jsonify({'error': 'Métricas no disponibles'}), 503
    return jsonify({'success': True, 'data': metrics1})


@app.route('/metrics-case2', methods=['GET'])
def metrics_case2():
    if not metrics2:
        return jsonify({'error': 'Métricas Caso 2 no disponibles'}), 503
    return jsonify({'success': True, 'data': metrics2})


@app.route('/metrics-case3', methods=['GET'])
def metrics_case3():
    if not metrics3:
        return jsonify({'error': 'Métricas Caso 3 no disponibles'}), 503
    return jsonify({'success': True, 'data': metrics3})


# ── GET /health ───────────────────────────────────────────────────────────────
@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'status':       'ok' if (model1 or model2 or model3) else 'degraded',
        'modelo1':      model1 is not None,
        'modelo2':      model2 is not None,
        'modelo3':      model3 is not None,
        'service':      'ImprimePe ML Service'
    })


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    print(f"[ML] Iniciando servidor en http://localhost:{port}")
    app.run(port=port, debug=False)
