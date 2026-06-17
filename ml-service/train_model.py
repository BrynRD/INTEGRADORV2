"""
Entrena el modelo Random Forest y lo guarda como model.pkl.
Ejecutar: python train_model.py
"""

import pandas as pd
import numpy as np
import pickle
import json
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import mean_absolute_error, r2_score

# ── 1. Cargar datos ──────────────────────────────────────────────────────────
df = pd.read_csv('training_data.csv')
print(f"Datos cargados: {len(df)} registros\n")

# ── 2. Encoding de variables categóricas ────────────────────────────────────
encoders = {}
cat_cols = ['print_type', 'priority', 'paper_type', 'finishing']

for col in cat_cols:
    le = LabelEncoder()
    df[col + '_enc'] = le.fit_transform(df[col])
    encoders[col] = le

# ── 3. Features y target ─────────────────────────────────────────────────────
feature_cols = ['print_type_enc', 'priority_enc', 'paper_type_enc',
                'finishing_enc', 'quantity', 'width_cm', 'height_cm', 'area_m2']

X = df[feature_cols]
y = df['actual_hours']

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# ── 4. Entrenar modelo ───────────────────────────────────────────────────────
model = RandomForestRegressor(
    n_estimators=200,
    max_depth=12,
    min_samples_split=4,
    random_state=42,
    n_jobs=-1
)
model.fit(X_train, y_train)

# ── 5. Evaluar ───────────────────────────────────────────────────────────────
y_pred = model.predict(X_test)
mae    = mean_absolute_error(y_test, y_pred)
r2     = r2_score(y_test, y_pred)
cv     = cross_val_score(model, X, y, cv=5, scoring='r2')

print(f"MAE  (Error Absoluto Medio): {mae:.2f} horas")
print(f"R²   (Precisión del modelo): {r2:.4f}  ({r2*100:.1f}%)")
print(f"CV   (Validación cruzada):   {cv.mean():.4f} ± {cv.std():.4f}")

# Importancia de variables
importances = pd.Series(model.feature_importances_, index=feature_cols)
print(f"\nImportancia de variables:")
print(importances.sort_values(ascending=False).to_string())

# ── 6. Guardar modelo y encoders ─────────────────────────────────────────────
with open('model.pkl', 'wb') as f:
    pickle.dump({'model': model, 'encoders': encoders, 'feature_cols': feature_cols}, f)

# Guardar métricas para mostrar en el dashboard
metrics = {
    'mae':        round(mae, 2),
    'r2':         round(r2, 4),
    'r2_pct':     round(r2 * 100, 1),
    'cv_mean':    round(float(cv.mean()), 4),
    'cv_std':     round(float(cv.std()), 4),
    'train_size': len(X_train),
    'test_size':  len(X_test),
    'n_features': len(feature_cols),
    'algorithm':  'Random Forest Regressor',
    'n_trees':    200
}
with open('model_metrics.json', 'w') as f:
    json.dump(metrics, f, indent=2)

print(f"\nModelo guardado en model.pkl")
print(f"Métricas guardadas en model_metrics.json")
