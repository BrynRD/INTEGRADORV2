# GUÍA APF3 — Qué archivo usar para cada sección

---

## I. RESUMEN TÉCNICO
*Esto lo redactas tú en Word.* No hay archivos técnicos aquí.

---

## II. ARQUITECTURA DEL SOFTWARE

### 2.2 Diagrama de Arquitectura
**Archivo:** `ML_REPORT.md` → Sección 1 (diagrama en texto)
**O puedes usar:** el diagrama que está al inicio de `ML_REPORT.md`

### 2.3 Tecnologías
| Componente | Tecnología |
|------------|------------|
| Frontend | Next.js (React) |
| Backend | Express (Node.js) |
| Base de Datos | MySQL |
| ML | Flask + Scikit-Learn |

**Archivo:** `backend/package.json` y `ml-service/requirements.txt`

---

## III. IMPLEMENTACIÓN DE LA BASE DE DATOS

### 3.2 Tablas y 3.3 Diccionario de datos
**Archivo:** `ML_REPORT.md` → **Sección 2** (tabla por tabla con todas las columnas)
**Modelos Sequelize:** `backend/src/models/` (un archivo .js por tabla)

### 3.4 Evidencias (capturas)
Tienes que tomar capturas tú mismo desde MySQL Workbench o Railway.

---

## IV. VARIABLES PARA ML

### 4.1 Problema a resolver
**Archivo:** `machine.md` (el documento original que me diste)

### 4.2 Variable objetivo y 4.3 Variables predictoras
**Archivo:** `ML_REPORT.md` → **Sección 3** (tablas completas para Caso 1, 2 y 3)

### Resumen rápido (Caso 2 — Prioridad):
- **Objetivo:** `prioridad_produccion` (Alta/Media/Baja)
- **Predictoras:** cantidad_unidades, tipo_trabajo, tipo_material, maquina_utilizada, tiempo_total_h, fecha_prometida

### Resumen rápido (Caso 3 — Merma):
- **Objetivo:** `riesgo_merma` (ALTO/MEDIO/BAJO)
- **Predictoras:** tipo_insumo, cantidad_planificada, cantidad_utilizada, tipo_trabajo, tipo_material, maquina_utilizada, operario_asignado

---

## V. CONSTRUCCIÓN DEL DATASET

### 5.1 Diseño y 5.2 Atributos
**Archivo:** `ML_REPORT.md` → **Sección 4**

### 5.3 Fuente de datos → **SIMULADOS** (sintéticos)

### 5.4 Evidencia del dataset (captura del CSV)
**Archivos CSV:**
- `ml-service/training_data_case2.csv`
- `ml-service/training_data_case3.csv`
- `ml-service/training_data.csv` (Caso 1)

Abrelos con Excel o bloc de notas y toma captura.

### Código que genera los datos:
- `ml-service/generate_data_case2.py`
- `ml-service/generate_data_case3.py`

---

## VI. IMPLEMENTACIÓN DEL MODELO ML

### 6.1 Herramientas
Python, Pandas, Scikit-Learn, Matplotlib (está en `ml-service/requirements.txt`)

### 6.2 Algoritmos evaluados
**Archivo:** `ML_REPORT.md` → **Sección 5** (descripción de cada algoritmo)

### Código de entrenamiento:
- `ml-service/train_case2.py` (entrena los 3 algoritmos para Prioridad)
- `ml-service/train_case3.py` (entrena los 3 algoritmos para Merma)

### 6.3 Configuración
- Split: 80% entrenamiento / 20% prueba
- Validación: métricas directas (Accuracy, Precision, Recall, F1)
- Variables usadas: las de la sección IV

---

## VII. RESULTADOS

### 7.1 Métricas por algoritmo
**Archivo:** `ML_REPORT.md` → **Sección 6** (tablas completas con números)

**O desde JSON:**
| Archivo | Contenido |
|---------|-----------|
| `ml-service/model_case2_metrics.json` | Métricas Caso 2 |
| `ml-service/model_case3_metrics.json` | Métricas Caso 3 |

### 7.2 Matrices de Confusión
**Imágenes:**
- `ml-service/case2_confusion_matrices.png`
- `ml-service/case3_confusion_matrices.png`

### 7.3 Gráficos
| Imagen | Para qué sección |
|--------|-----------------|
| `ml-service/case2_decision_tree.png` | Árbol de decisión |
| `ml-service/case3_decision_tree.png` | Árbol de decisión |
| `ml-service/case2_feature_importance.png` | Importancia de variables |
| `ml-service/case3_feature_importance.png` | Importancia de variables |
| `ml-service/case2_roc_curves.png` | Curva ROC |
| `ml-service/case3_roc_curves.png` | Curva ROC |

---

## VIII. SELECCIÓN DEL ALGORITMO FINAL

**Archivo:** `ML_REPORT.md` → **Sección 9 y 10**

| Caso | Mejor algoritmo | F1 |
|------|----------------|-----|
| Caso 2 (Prioridad) | **Regresión Logística** | 0.7712 |
| Caso 3 (Merma) | **Árbol de Decisión** | 0.5326 |

---

## IX. CASOS DE PRUEBA

**Archivo:** `ML_REPORT.md` → **Sección 11** (10 casos ya escritos, 5 por caso)

Solo tienes que probarlos en el frontend y capturar pantalla.

---

## X. CONCLUSIONES

**Archivo:** `ML_REPORT.md` → **Sección 12** (5 conclusiones ya redactadas)

---

## XI. ANEXOS
- **Código fuente:** toda la carpeta `ml-service/`
- **Dataset:** los archivos CSV
- **Capturas:** las que tú tomes del frontend

---

## Archivo Único para tu Informe

Usa **`ML_REPORT.md`** que ya tiene TODO armado:
- Secciones numeradas
- Tablas de métricas con números reales
- Matrices de confusión
- 10 casos de prueba
- 5 conclusiones

Solo falta que **reemplaces los placeholders** por tus datos (universidad, nombres) y **pegues las capturas** de pantalla.
