"""
Genera dataset sintético para Caso 3: Predicción de Mermas y Desperdicios.
Columnas: tipo_insumo, cantidad_planificada, cantidad_utilizada, tipo_trabajo,
          tipo_material, maquina_utilizada, operario_asignado, riesgo_merma
"""

import pandas as pd
import numpy as np

np.random.seed(42)
n = 500

tipos_insumo    = ['papel_bond', 'papel_couche', 'lona', 'tinta_negra', 'tinta_color', 'adhesivo', 'lamina']
tipos_trabajo   = ['flyer', 'brochure', 'banner', 'poster', 'catalogo', 'packaging', 'tarjeta', 'libro']
tipos_material  = ['bond_80', 'couche_150', 'couche_300', 'kraft', 'adhesivo', 'lona']
maquinas        = ['OFF-01', 'DIG-01', 'DIG-02', 'LGF-01', 'COR-01']
operarios       = ['OP-001', 'OP-002', 'OP-003', 'OP-004', 'OP-005']

data = {
    'tipo_insumo':          np.random.choice(tipos_insumo, n),
    'cantidad_planificada': np.random.randint(100, 10000, n),
    'tipo_trabajo':         np.random.choice(tipos_trabajo, n),
    'tipo_material':        np.random.choice(tipos_material, n),
    'maquina_utilizada':    np.random.choice(maquinas, n),
    'operario_asignado':    np.random.choice(operarios, n),
}

df = pd.DataFrame(data)

# cantidad_utilizada: simular pérdida respecto a lo planificado
df['cantidad_utilizada'] = df['cantidad_planificada'] * np.random.uniform(1.0, 1.4, n)
df['cantidad_utilizada'] = df['cantidad_utilizada'].astype(int)

# Generar riesgo de merma basado en reglas heuristicas
def asignar_riesgo(row):
    score = 0
    # Diferencia entre utilizado y planificado
    diff_pct = (row['cantidad_utilizada'] - row['cantidad_planificada']) / row['cantidad_planificada']
    if diff_pct > 0.25:
        score += 2
    elif diff_pct > 0.15:
        score += 1
    if row['tipo_trabajo'] in ['banner', 'packaging']:
        score += 1
    if row['tipo_insumo'] in ['tinta_color', 'lona']:
        score += 1
    if row['maquina_utilizada'] in ['OFF-01', 'LGF-01']:
        score += 1
    if row['operario_asignado'] in ['OP-003', 'OP-005']:
        score += 1
    score += np.random.choice([-1, 0, 0, 1])
    score = max(0, min(4, score))
    if score >= 3:
        return 'ALTO'
    elif score >= 1:
        return 'MEDIO'
    return 'BAJO'

df['riesgo_merma'] = df.apply(asignar_riesgo, axis=1)

print(f"Distribución de riesgo de merma:")
print(df['riesgo_merma'].value_counts())
print(f"\nDataset guardado: training_data_case3.csv ({len(df)} registros)")

df.to_csv('training_data_case3.csv', index=False)
