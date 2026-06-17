"""
Genera dataset sintético para Caso 2: Clasificación de Prioridad de Producción.
Columnas: cantidad_unidades, tipo_trabajo, tipo_material, maquina_utilizada,
          tiempo_total_h, fecha_prometida, prioridad_produccion
"""

import pandas as pd
import numpy as np
from datetime import datetime, timedelta

np.random.seed(42)
n = 500

tipos_trabajo   = ['flyer', 'brochure', 'banner', 'poster', 'catalogo', 'packaging', 'tarjeta', 'libro']
tipos_material  = ['bond_80', 'couche_150', 'couche_300', 'kraft', 'adhesivo', 'lona']
maquinas        = ['OFF-01', 'DIG-01', 'DIG-02', 'LGF-01', 'COR-01']

data = {
    'cantidad_unidades': np.random.randint(50, 10000, n),
    'tipo_trabajo':      np.random.choice(tipos_trabajo, n),
    'tipo_material':     np.random.choice(tipos_material, n),
    'maquina_utilizada': np.random.choice(maquinas, n),
    'tiempo_total_h':    np.round(np.random.uniform(0.5, 48, n), 1),
}

hoy = datetime.now()
data['fecha_prometida'] = [
    (hoy + timedelta(days=int(d))).strftime('%Y-%m-%d')
    for d in np.random.randint(1, 60, n)
]

df = pd.DataFrame(data)

# Generar prioridad basada en reglas heuristicas con ruido
def asignar_prioridad(row):
    score = 0
    if row['cantidad_unidades'] > 5000:
        score += 2
    elif row['cantidad_unidades'] > 1000:
        score += 1
    if row['tiempo_total_h'] > 24:
        score += 2
    elif row['tiempo_total_h'] > 12:
        score += 1
    dias = (datetime.strptime(row['fecha_prometida'], '%Y-%m-%d') - datetime.now()).days
    if dias < 7:
        score += 2
    elif dias < 15:
        score += 1
    if row['tipo_trabajo'] in ['banner', 'packaging']:
        score += 1
    # Ruido
    score += np.random.choice([-1, 0, 0, 1])
    score = max(0, min(4, score))
    if score >= 3:
        return 'Alta'
    elif score >= 1:
        return 'Media'
    return 'Baja'

df['prioridad_produccion'] = df.apply(asignar_prioridad, axis=1)

print(f"Distribución de prioridades:")
print(df['prioridad_produccion'].value_counts())
print(f"\nDataset guardado: training_data_case2.csv ({len(df)} registros)")

df.to_csv('training_data_case2.csv', index=False)
