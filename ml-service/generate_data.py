"""
Genera datos sintéticos de pedidos de impresión para entrenar el modelo.
Los tiempos se basan en lógica realista de una imprenta.
"""

import pandas as pd
import numpy as np
import random

random.seed(42)
np.random.seed(42)

PRINT_TYPES   = ['digital', 'offset', 'large_format', 'sublimation']
PRIORITIES    = ['urgent', 'high', 'normal', 'low']
PAPER_TYPES   = ['bond_80', 'couche_150', 'couche_300', 'canvas', 'vinyl', 'none']
FINISHINGS    = ['none', 'matte_lamination', 'glossy_lamination', 'uv_spot', 'folding', 'cutting']

# Base de horas según tipo de impresión
BASE_HOURS = {
    'digital':      2.0,
    'offset':       5.0,
    'large_format': 3.5,
    'sublimation':  4.0,
}

# Multiplicadores
PRIORITY_MULT = {'urgent': 0.7, 'high': 0.85, 'normal': 1.0, 'low': 1.15}
FINISHING_ADD = {'none': 0, 'matte_lamination': 1.5, 'glossy_lamination': 1.5,
                 'uv_spot': 2.0, 'folding': 1.0, 'cutting': 0.8}

def generate_record():
    print_type  = random.choice(PRINT_TYPES)
    priority    = random.choice(PRIORITIES)
    paper_type  = random.choice(PAPER_TYPES)
    finishing   = random.choice(FINISHINGS)
    quantity    = random.randint(50, 10000)
    width_cm    = round(random.uniform(5, 300), 1)
    height_cm   = round(random.uniform(5, 200), 1)
    area_m2     = (width_cm * height_cm) / 10000

    # Calcular horas reales con algo de ruido
    hours = BASE_HOURS[print_type]
    hours += (quantity / 1000) * 0.3
    hours += area_m2 * 0.5
    hours *= PRIORITY_MULT[priority]
    hours += FINISHING_ADD[finishing]
    hours += np.random.normal(0, 0.4)   # ruido realista
    hours = max(0.5, round(hours, 2))

    return {
        'print_type':  print_type,
        'priority':    priority,
        'paper_type':  paper_type,
        'finishing':   finishing,
        'quantity':    quantity,
        'width_cm':    width_cm,
        'height_cm':   height_cm,
        'area_m2':     round(area_m2, 4),
        'actual_hours': hours
    }

records = [generate_record() for _ in range(500)]
df = pd.DataFrame(records)
df.to_csv('training_data.csv', index=False)
print(f"Generados {len(df)} registros de entrenamiento.")
print(df.describe())
