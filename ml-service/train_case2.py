"""
Entrena y compara 3 clasificadores para Caso 2: Prioridad de Producción.
Algoritmos: Árbol de Decisión, Random Forest, Regresión Logística.
Guardan métricas, matrices de confusión, y el mejor modelo.
"""

import pandas as pd
import numpy as np
import pickle
import json
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier, plot_tree
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix, roc_curve, auc
from sklearn.preprocessing import label_binarize

df = pd.read_csv('training_data_case2.csv')
print(f"Datos cargados: {len(df)} registros\n")

# ── Encoding ──
cat_cols = ['tipo_trabajo', 'tipo_material', 'maquina_utilizada']
encoders = {}
for col in cat_cols:
    le = LabelEncoder()
    df[col + '_enc'] = le.fit_transform(df[col])
    encoders[col] = le

# fecha_prometida → días restantes
from datetime import datetime
hoy = datetime.now()
df['dias_restantes'] = df['fecha_prometida'].apply(
    lambda x: (datetime.strptime(x, '%Y-%m-%d') - hoy).days
)

feature_cols = ['cantidad_unidades', 'tipo_trabajo_enc', 'tipo_material_enc',
                'maquina_utilizada_enc', 'tiempo_total_h', 'dias_restantes']
X = df[feature_cols]
y = df['prioridad_produccion']

le_y = LabelEncoder()
y_enc = le_y.fit_transform(y)
classes = le_y.classes_
print(f"Clases: {list(classes)}\n")

X_train, X_test, y_train, y_test = train_test_split(X, y_enc, test_size=0.2, random_state=42, stratify=y_enc)

# Escalar para Regresión Logística
scaler = StandardScaler()
X_train_s = scaler.fit_transform(X_train)
X_test_s  = scaler.transform(X_test)

# ── Modelos ──
models = {
    'Árbol de Decisión': DecisionTreeClassifier(max_depth=6, random_state=42),
    'Random Forest':     RandomForestClassifier(n_estimators=200, max_depth=10, random_state=42, n_jobs=-1),
    'Regresión Logística': LogisticRegression(max_iter=1000, random_state=42)
}

results = []
best_model = None
best_f1 = 0
best_name = ''

for name, model in models.items():
    if name == 'Regresión Logística':
        model.fit(X_train_s, y_train)
        y_pred = model.predict(X_test_s)
    else:
        model.fit(X_train, y_train)
        y_pred = model.predict(X_test)

    acc  = accuracy_score(y_test, y_pred)
    prec = precision_score(y_test, y_pred, average='weighted', zero_division=0)
    rec  = recall_score(y_test, y_pred, average='weighted', zero_division=0)
    f1   = f1_score(y_test, y_pred, average='weighted', zero_division=0)
    cm    = confusion_matrix(y_test, y_pred)

    results.append({'Algoritmo': name, 'Accuracy': round(acc,4), 'Precision': round(prec,4),
                    'Recall': round(rec,4), 'F1': round(f1,4), 'model': model, 'cm': cm})

    print(f"\n{'='*40}")
    print(f"  {name}")
    print(f"{'='*40}")
    print(f"  Accuracy:  {acc:.4f}")
    print(f"  Precision: {prec:.4f}")
    print(f"  Recall:    {rec:.4f}")
    print(f"  F1-Score:  {f1:.4f}")
    print(f"  Matriz de Confusión:\n{cm}")

    if f1 > best_f1:
        best_f1 = f1
        best_model = model
        best_name = name

# ── Guardar mejor modelo ──
bundle = {
    'model':        best_model,
    'encoders':     encoders,
    'feature_cols': feature_cols,
    'classes':      list(classes),
    'scaler':       scaler,
    'algorithm':    best_name,
    'metrics':      results
}
with open('model_case2.pkl', 'wb') as f:
    pickle.dump(bundle, f)

# ── Gráficos ──
plt.rcParams['figure.dpi'] = 120

# Matrices de confusión
fig, axes = plt.subplots(1, 3, figsize=(14, 4))
for ax, r in zip(axes, results):
    im = ax.imshow(r['cm'], cmap='Blues')
    ax.set_title(r['Algoritmo'])
    ax.set_xticks(range(len(classes)))
    ax.set_yticks(range(len(classes)))
    ax.set_xticklabels(classes)
    ax.set_yticklabels(classes)
    for i in range(len(classes)):
        for j in range(len(classes)):
            ax.text(j, i, r['cm'][i,j], ha='center', va='center')
plt.tight_layout()
plt.savefig('case2_confusion_matrices.png')
print(f"\nMatrices guardadas: case2_confusion_matrices.png")

# Curvas ROC (one-vs-rest)
y_test_bin = label_binarize(y_test, classes=range(len(classes)))
fig, ax = plt.subplots(figsize=(8, 6))
for name, model in models.items():
    if name == 'Regresión Logística':
        y_score = model.predict_proba(X_test_s)
    else:
        y_score = model.predict_proba(X_test)
    for i, cls_name in enumerate(classes):
        fpr, tpr, _ = roc_curve(y_test_bin[:, i], y_score[:, i])
        roc_auc = auc(fpr, tpr)
        ax.plot(fpr, tpr, label=f'{name} ({cls_name}) AUC={roc_auc:.2f}')
ax.plot([0,1],[0,1],'k--')
ax.set_xlabel('Tasa de Falsos Positivos')
ax.set_ylabel('Tasa de Verdaderos Positivos')
ax.set_title('Curvas ROC — Caso 2: Prioridad de Producción')
ax.legend(fontsize=7)
plt.tight_layout()
plt.savefig('case2_roc_curves.png')
print(f"Curvas ROC guardadas: case2_roc_curves.png")

# Árbol de decisión
dt = models['Árbol de Decisión']
fig, ax = plt.subplots(figsize=(16, 8))
plot_tree(dt, feature_names=feature_cols, class_names=list(classes), filled=True, ax=ax, fontsize=8)
plt.title('Árbol de Decisión — Caso 2')
plt.tight_layout()
plt.savefig('case2_decision_tree.png')
print(f"Árbol guardado: case2_decision_tree.png")

# Importancia de variables (Random Forest)
rf = models['Random Forest']
importances = pd.Series(rf.feature_importances_, index=feature_cols).sort_values(ascending=False)
fig, ax = plt.subplots(figsize=(8, 4))
importances.plot(kind='bar', ax=ax, color='steelblue')
ax.set_title('Importancia de Variables — Random Forest (Caso 2)')
ax.set_ylabel('Importancia')
plt.tight_layout()
plt.savefig('case2_feature_importance.png')
print(f"Importancia guardada: case2_feature_importance.png")

# ── Guardar métricas JSON ──
metrics_json = []
for r in results:
    metrics_json.append({
        'Algoritmo': r['Algoritmo'],
        'Accuracy':  r['Accuracy'],
        'Precision': r['Precision'],
        'Recall':    r['Recall'],
        'F1':        r['F1'],
        'MatrizConfusion': r['cm'].tolist()
    })

with open('model_case2_metrics.json', 'w') as f:
    json.dump({
        'resultados': metrics_json,
        'mejor_algoritmo': best_name,
        'clases': list(classes),
        'n_muestras': len(df)
    }, f, indent=2, ensure_ascii=False)

print(f"\n{'='*40}")
print(f"  MEJOR MODELO: {best_name} (F1={best_f1:.4f})")
print(f"{'='*40}")
print(f"Métricas guardadas: model_case2_metrics.json")
