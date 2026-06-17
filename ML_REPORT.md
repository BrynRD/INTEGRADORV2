# REPORTE TÉCNICO — ImprimePe: Sistema de Machine Learning para Gestión de Producción

> **Curso:** APF3 — [Nombre del Curso]  
> **Institución:** [Nombre de la Universidad]  
> **Integrantes:** [Nombres del equipo]  
> **Fecha:** Junio 2026

---

## Índice

1. [Arquitectura del Sistema](#1-arquitectura-del-sistema)
2. [Base de Datos — Diccionario de Tablas](#2-base-de-datos--diccionario-de-tablas)
3. [Variables de los Modelos ML](#3-variables-de-los-modelos-ml)
4. [Diseño de los Datasets](#4-diseño-de-los-datasets)
5. [Algoritmos Implementados](#5-algoritmos-implementados)
6. [Resultados y Métricas](#6-resultados-y-métricas)
7. [Matrices de Confusión](#7-matrices-de-confusión)
8. [Curvas ROC](#8-curvas-roc)
9. [Comparación de Algoritmos](#9-comparación-de-algoritmos)
10. [Selección del Mejor Algoritmo](#10-selección-del-mejor-algoritmo)
11. [Casos de Prueba](#11-casos-de-prueba)
12. [Conclusiones](#12-conclusiones)
13. [Anexos — Capturas de Pantalla](#13-anexos--capturas-de-pantalla)

---

## 1. Arquitectura del Sistema

### Diagrama de Arquitectura

```
┌─────────────────────────────────────────────────────────────────────┐
│                        FRONTEND (Next.js)                            │
│                    http://localhost:5173                              │
│                                                                       │
│  ┌──────────────┐  ┌──────────────────┐  ┌────────────────────────┐ │
│  │ Login / Auth  │  │ Orders / Crud    │  │ ML Prediction Panels   │ │
│  │ (JWT)         │  │ (Create, List)   │  │ (Casos 1, 2, 3)      │ │
│  └──────┬───────┘  └────────┬─────────┘  └───────────┬────────────┘ │
└─────────┼───────────────────┼─────────────────────────┼──────────────┘
          │                   │                         │
          ▼                   ▼                         ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      BACKEND (Express + Sequelize)                   │
│                    http://localhost:3000                              │
│                                                                       │
│  ┌──────────────┐  ┌──────────────────┐  ┌────────────────────────┐ │
│  │ Auth Service  │  │ Order Service    │  │ ML Service Client     │ │
│  │ (JWT + bcrypt)│  │ (CRUD + Tracking)│  │ (HTTP calls a Flask)  │ │
│  └──────┬───────┘  └────────┬─────────┘  └───────────┬────────────┘ │
└─────────┼───────────────────┼─────────────────────────┼──────────────┘
          │                   │                         │
          ▼                   ▼                         ▼
┌──────────────────┐  ┌──────────────────┐  ┌────────────────────────┐ │
│   MySQL DB        │  │   Redis Cache    │  │   ML SERVICE (Flask)  │ │
│   (Railway)       │  │   (Opcional)     │  │   http://localhost:5000│ │
│                   │  │                  │  │                        │ │
│  8 tablas         │  │                  │  │  Caso 1: Random Forest  │ │
│  orders, clients, │  │                  │  │  Caso 2: Reg. Logística │ │
│  users, etc.      │  │                  │  │  Caso 3: Árbol Decisión │ │
└──────────────────┘  └──────────────────┘  └────────────────────────┘
```

### Flujo de Datos para Predicciones ML

```
Usuario llena formulario en Frontend
          │
          ▼
Frontend llama a Flask ML Service directamente (API REST)
          │
          ▼
Flask carga el modelo .pkl y hace la inferencia
          │
          ▼
Flask devuelve JSON con predicción + confianza + probabilidades
          │
          ▼
Frontend muestra resultados en paneles informativos
```

---

## 2. Base de Datos — Diccionario de Tablas

### Tabla: `users`

| Columna | Tipo | Restricciones | Descripción |
|---------|------|---------------|-------------|
| `id` | INTEGER UNSIGNED | PK, AutoIncrement | Identificador único |
| `email` | STRING(120) | NOT NULL, UNIQUE, isEmail | Correo electrónico |
| `password_hash` | STRING(255) | NOT NULL, excluida por defecto | Hash bcrypt |
| `full_name` | STRING(150) | NOT NULL | Nombre completo |
| `role` | ENUM('admin','supervisor','operator') | NOT NULL, DEFAULT 'operator' | Rol del usuario |
| `is_active` | TINYINT | NOT NULL, DEFAULT 1 | Estado activo/inactivo |
| `created_at` | DATETIME | — | Fecha de creación |
| `updated_at` | DATETIME | — | Fecha de actualización |

### Tabla: `clients`

| Columna | Tipo | Restricciones | Descripción |
|---------|------|---------------|-------------|
| `id` | INTEGER UNSIGNED | PK, AutoIncrement | Identificador único |
| `ruc` | STRING(11) | NOT NULL, UNIQUE | RUC (Perú) |
| `company_name` | STRING(150) | NOT NULL | Razón social |
| `contact_name` | STRING(100) | NOT NULL | Nombre de contacto |
| `email` | STRING(120) | NOT NULL | Correo |
| `phone` | STRING(20) | NOT NULL | Teléfono |
| `address` | STRING(255) | NULLABLE | Dirección |
| `city` | STRING(80) | NULLABLE | Ciudad |
| `is_active` | TINYINT | NOT NULL, DEFAULT 1 | Estado activo |
| `created_at` | DATETIME | — | Creación |
| `updated_at` | DATETIME | — | Actualización |

### Tabla: `orders`

| Columna | Tipo | Restricciones | Descripción |
|---------|------|---------------|-------------|
| `id` | INTEGER UNSIGNED | PK, AutoIncrement | Identificador |
| `order_number` | STRING(20) | NOT NULL, UNIQUE | N° de orden (ORD-YYYY-NNN) |
| `client_id` | INTEGER UNSIGNED | NOT NULL, FK → clients.id | Cliente |
| `status` | ENUM(...7) | NOT NULL, DEFAULT 'draft' | Estado |
| `priority` | ENUM('low','normal','high','urgent') | NOT NULL, DEFAULT 'normal' | Prioridad |
| `print_type` | ENUM('offset','digital','large_format','mixed') | NOT NULL | Tipo impresión |
| `estimated_delivery_date` | DATEONLY | NOT NULL | Fecha prometida |
| `actual_delivery_date` | DATEONLY | NULLABLE | Fecha real entrega |
| `total_amount` | DECIMAL(12,2) | NOT NULL, DEFAULT 0.00 | Monto total |
| `notes` | TEXT | NULLABLE | Notas |
| `created_at` | DATETIME | — | Creación |
| `updated_at` | DATETIME | — | Actualización |

### Tabla: `order_items`

| Columna | Tipo | Restricciones | Descripción |
|---------|------|---------------|-------------|
| `id` | INTEGER UNSIGNED | PK, AutoIncrement | Identificador |
| `order_id` | INTEGER UNSIGNED | NOT NULL, FK → orders.id | Orden padre |
| `product_name` | STRING(150) | NOT NULL | Nombre producto |
| `product_type` | STRING(50) | NOT NULL | Tipo producto |
| `quantity` | INTEGER UNSIGNED | NOT NULL | Cantidad |
| `width_cm` | DECIMAL(8,2) | NULLABLE | Ancho (cm) |
| `height_cm` | DECIMAL(8,2) | NULLABLE | Alto (cm) |
| `paper_type` | STRING(100) | NULLABLE | Tipo papel |
| `colors` | STRING(30) | NULLABLE | Colores |
| `finishing` | STRING(150) | NULLABLE | Acabado |
| `unit_price` | DECIMAL(10,4) | NOT NULL, DEFAULT 0 | Precio unitario |
| `subtotal` | DECIMAL(12,2) | NOT NULL, DEFAULT 0 | Subtotal |
| `notes` | TEXT | NULLABLE | Notas |

### Tabla: `production_stages`

| Columna | Tipo | Restricciones | Descripción |
|---------|------|---------------|-------------|
| `id` | INTEGER UNSIGNED | PK, AutoIncrement | Identificador |
| `name` | STRING(100) | NOT NULL, UNIQUE | Nombre etapa |
| `description` | TEXT | NULLABLE | Descripción |
| `sequence_order` | INTEGER UNSIGNED | NOT NULL, UNIQUE | Orden secuencial |
| `estimated_duration_hours` | DECIMAL(5,2) | NULLABLE | Duración estimada (h) |
| `is_active` | TINYINT | NOT NULL, DEFAULT 1 | Activa |

### Tabla: `order_tracking`

| Columna | Tipo | Restricciones | Descripción |
|---------|------|---------------|-------------|
| `id` | INTEGER UNSIGNED | PK, AutoIncrement | Identificador |
| `order_id` | INTEGER UNSIGNED | NOT NULL, FK → orders.id | Orden |
| `stage_id` | INTEGER UNSIGNED | NOT NULL, FK → stages.id | Etapa |
| `operator_id` | INTEGER UNSIGNED | NULLABLE, FK → operators.id | Operador |
| `machine_id` | INTEGER UNSIGNED | NULLABLE, FK → machines.id | Máquina |
| `status` | ENUM('pending','in_progress','completed','skipped','blocked') | NOT NULL, DEFAULT 'pending' | Estado |
| `started_at` | DATETIME | NULLABLE | Inicio |
| `completed_at` | DATETIME | NULLABLE | Fin |
| `notes` | TEXT | NULLABLE | Notas |
| `created_at` | DATETIME | — | Creación |

### Tabla: `operators`

| Columna | Tipo | Restricciones | Descripción |
|---------|------|---------------|-------------|
| `id` | INTEGER UNSIGNED | PK, AutoIncrement | Identificador |
| `first_name` | STRING(80) | NOT NULL | Nombres |
| `last_name` | STRING(80) | NOT NULL | Apellidos |
| `email` | STRING(120) | UNIQUE | Correo |
| `phone` | STRING(20) | NULLABLE | Teléfono |
| `status` | ENUM('active','inactive','on_leave') | NOT NULL, DEFAULT 'active' | Estado |
| `is_active` | TINYINT | NOT NULL, DEFAULT 1 | Activo |
| `created_at` | DATETIME | — | Creación |
| `updated_at` | DATETIME | — | Actualización |

### Tabla: `machines`

| Columna | Tipo | Restricciones | Descripción |
|---------|------|---------------|-------------|
| `id` | INTEGER UNSIGNED | PK, AutoIncrement | Identificador |
| `code` | STRING(20) | NOT NULL | Código máquina |
| `name` | STRING(100) | NOT NULL | Nombre |
| `machine_type` | STRING(50) | NULLABLE | Tipo |
| `status` | STRING(30) | NOT NULL, DEFAULT 'available' | Estado |

---

## 3. Variables de los Modelos ML

### Caso 1 — Predicción de Tiempo de Producción

| Variable | Tipo | Rol | Descripción |
|----------|------|-----|-------------|
| `print_type` | Categórica | Entrada | Tipo de impresión (digital, offset, large_format, mixed) |
| `priority` | Categórica | Entrada | Prioridad (low, normal, high, urgent) |
| `paper_type` | Categórica | Entrada | Tipo de papel (bond_80, couche_150, couche_300, etc.) |
| `finishing` | Categórica | Entrada | Acabado (none, gloss_lamination, matte_lamination, etc.) |
| `quantity` | Numérica | Entrada | Cantidad de unidades |
| `width_cm` | Numérica | Entrada | Ancho en centímetros |
| `height_cm` | Numérica | Entrada | Alto en centímetros |
| `area_m2` | Numérica | Entrada | Área calculada en metros cuadrados |
| `actual_hours` | Numérica | **Objetivo** | Horas reales de producción |

### Caso 2 — Clasificación de Prioridad de Producción

| Variable | Tipo | Rol | Descripción |
|----------|------|-----|-------------|
| `cantidad_unidades` | Numérica | Entrada | Cantidad de unidades del pedido |
| `tipo_trabajo` | Categórica | Entrada | Tipo (flyer, brochure, banner, poster, catalogo, packaging, tarjeta, libro) |
| `tipo_material` | Categórica | Entrada | Material (bond_80, couche_150, couche_300, kraft, adhesivo, lona) |
| `maquina_utilizada` | Categórica | Entrada | Máquina (OFF-01, DIG-01, DIG-02, LGF-01, COR-01) |
| `tiempo_total_h` | Numérica | Entrada | Tiempo total estimado en horas |
| `fecha_prometida` | Fecha | Entrada | Fecha prometida de entrega |
| `prioridad_produccion` | Categórica | **Objetivo** | **Alta / Media / Baja** |

### Caso 3 — Predicción de Riesgo de Merma

| Variable | Tipo | Rol | Descripción |
|----------|------|-----|-------------|
| `tipo_insumo` | Categórica | Entrada | Tipo de insumo (papel_bond, papel_couche, lona, tinta_negra, tinta_color, adhesivo, lamina) |
| `cantidad_planificada` | Numérica | Entrada | Cantidad planificada |
| `cantidad_utilizada` | Numérica | Entrada | Cantidad realmente utilizada |
| `tipo_trabajo` | Categórica | Entrada | Tipo de trabajo |
| `tipo_material` | Categórica | Entrada | Tipo de material |
| `maquina_utilizada` | Categórica | Entrada | Máquina utilizada |
| `operario_asignado` | Categórica | Entrada | Operario asignado |
| `riesgo_merma` | Categórica | **Objetivo** | **ALTO / MEDIO / BAJO** |

---

## 4. Diseño de los Datasets

### Caso 1 — Tiempo de Producción

- **Tamaño:** 500 registros sintéticos
- **Split:** 80% entrenamiento (400) / 20% prueba (100)
- **Método de generación:** Combinaciones aleatorias de variables categóricas + números aleatorios + fórmula heurística con ruido gaussiano
- **Columnas:** `print_type`, `priority`, `paper_type`, `finishing`, `quantity`, `width_cm`, `height_cm`, `area_m2`, `actual_hours`

**Ejemplo de datos:**

```
print_type,priority,paper_type,finishing,quantity,width_cm,height_cm,area_m2,actual_hours
digital,urgent,none,glossy_lamination,4062,70.8,148.6,1.0521,4.32
digital,low,bond_80,none,1585,69.5,103.5,0.7193,3.21
```

### Caso 2 — Prioridad de Producción

- **Tamaño:** 500 registros sintéticos
- **Split:** 80% entrenamiento (400) / 20% prueba (100)
- **Distribución de clases:** Alta 348 (69.6%), Media 131 (26.2%), Baja 21 (4.2%)
- **Método de generación:** Reglas heurísticas (cantidad > 5000 → +2, fecha < 7 días → +2, etc.) + ruido aleatorio

**Ejemplo de datos:**

```
cantidad_unidades,tipo_trabajo,tipo_material,maquina_utilizada,tiempo_total_h,fecha_prometida,prioridad_produccion
7320,tarjeta,bond_80,LGF-01,30.1,2026-06-28,Alta
910,packaging,bond_80,DIG-02,30.5,2026-07-09,Alta
```

### Caso 3 — Riesgo de Merma

- **Tamaño:** 500 registros sintéticos
- **Split:** 80% entrenamiento (400) / 20% prueba (100)
- **Distribución de clases:** ALTO 234 (46.8%), MEDIO 214 (42.8%), BAJO 52 (10.4%)
- **Método de generación:** Diferencia porcentual entre cantidad planificada y utilizada + reglas por tipo de trabajo/insumo/máquina/operario + ruido

**Ejemplo de datos:**

```
tipo_insumo,cantidad_planificada,tipo_trabajo,tipo_material,maquina_utilizada,operario_asignado,cantidad_utilizada,riesgo_merma
lamina,3954,poster,couche_150,DIG-01,OP-002,4983,ALTO
tinta_negra,2591,banner,bond_80,DIG-02,OP-004,3156,MEDIO
```

---

## 5. Algoritmos Implementados

Para cada caso de clasificación (Casos 2 y 3) se implementaron y compararon 3 algoritmos. Para el Caso 1 se usó un único algoritmo (Random Forest Regressor).

### Árbol de Decisión (`DecisionTreeClassifier`)

- **Hiperparámetros:** `max_depth=6`, `random_state=42`
- **Ventajas:** Interpretable (se puede visualizar el árbol), no requiere escalado de datos
- **Desventajas:** Puede sobreajustar si no se limita la profundidad

### Random Forest (`RandomForestClassifier`)

- **Hiperparámetros:** `n_estimators=200`, `max_depth=10`, `random_state=42`, `n_jobs=-1`
- **Ventajas:** Robusto al sobreajuste, maneja bien datos desbalanceados, alta precisión
- **Desventajas:** Menos interpretable que un solo árbol, mayor costo computacional

### Regresión Logística (`LogisticRegression`)

- **Hiperparámetros:** `max_iter=1000`, `random_state=42`
- **Ventajas:** Rápido de entrenar, proporciona probabilidades calibradas, funciona bien con datos linealmente separables
- **Desventajas:** Asume linealidad en las relaciones, sensible a escalado de variables

### Para Caso 1 (Regresión)

- **Algoritmo:** `RandomForestRegressor` con `n_estimators=200`, `max_depth=10`
- **Métrica objetivo:** R² (coeficiente de determinación)

---

## 6. Resultados y Métricas

### Caso 1 — Predicción de Tiempo de Producción

| Métrica | Valor |
|---------|-------|
| **Algoritmo** | Random Forest Regressor |
| **Error Absoluto Medio (MAE)** | 0.69 horas |
| **R²** | 0.7611 (76.1%) |
| **R² Validación Cruzada (media)** | 0.7624 |
| **R² Validación Cruzada (std)** | 0.0418 |
| **N° de Árboles** | 200 |
| **Muestras de entrenamiento** | 400 |
| **Muestras de prueba** | 100 |

### Caso 2 — Clasificación de Prioridad de Producción

| Algoritmo | Accuracy | Precision | Recall | F1-Score |
|-----------|----------|-----------|--------|----------|
| Árbol de Decisión | 0.7600 | 0.7887 | 0.7600 | **0.7704** |
| Random Forest | 0.7700 | 0.7748 | 0.7700 | 0.7684 |
| **Regresión Logística** | **0.7700** | **0.7819** | **0.7700** | **0.7712** |

### Caso 3 — Predicción de Riesgo de Merma

| Algoritmo | Accuracy | Precision | Recall | F1-Score |
|-----------|----------|-----------|--------|----------|
| **Árbol de Decisión** | **0.5300** | **0.5361** | **0.5300** | **0.5326** |
| Random Forest | 0.5500 | 0.5037 | 0.5500 | 0.5255 |
| Regresión Logística | 0.5500 | 0.5098 | 0.5500 | 0.5291 |

> **Nota:** Los valores relativamente bajos en Caso 3 se deben a la naturaleza sintética del dataset y al solapamiento entre las clases ALTO y MEDIO. En un escenario real con datos históricos se esperaría un mejor desempeño.

---

## 7. Matrices de Confusión

### Caso 2 — Árbol de Decisión

```
                Predicho
              Alta  Baja  Media
    Alta       58     0     12
Real Baja       0     3      1
    Media       6     5     15
```

### Caso 2 — Random Forest

```
                Predicho
              Alta  Baja  Media
    Alta       62     0      8
Real Baja       0     3      1
    Media       9     5     12
```

### Caso 2 — Regresión Logística (Mejor Modelo)

```
                Predicho
              Alta  Baja  Media
    Alta       62     0      8
Real Baja       0     3      1
    Media       8     6     12
```

### Caso 3 — Árbol de Decisión (Mejor Modelo)

```
                Predicho
              ALTO  BAJO  MEDIO
    ALTO       28     0     19
Real BAJO       1     4      5
    MEDIO      15     7     21
```

### Caso 3 — Random Forest

```
                Predicho
              ALTO  BAJO  MEDIO
    ALTO       31     0     16
Real BAJO       0     0     10
    MEDIO      18     1     24
```

### Caso 3 — Regresión Logística

```
                Predicho
              ALTO  BAJO  MEDIO
    ALTO       33     0     14
Real BAJO       0     0     10
    MEDIO      18     3     22
```

> 📸 **Insertar aquí:** `ml-service/case2_confusion_matrices.png`  
> 📸 **Insertar aquí:** `ml-service/case3_confusion_matrices.png`

---

## 8. Curvas ROC

### Caso 2

![Curvas ROC Caso 2](ml-service/case2_roc_curves.png)

Se observan curvas para cada clase (Alta, Baja, Media) para los tres algoritmos. El Área Bajo la Curva (AUC) mide la capacidad del modelo para distinguir entre clases. Un AUC cercano a 1.0 indica discriminación perfecta.

### Caso 3

![Curvas ROC Caso 3](ml-service/case3_roc_curves.png)

---

## 9. Comparación de Algoritmos

### Caso 2 — Prioridad de Producción

| Aspecto | Árbol Decisión | Random Forest | Regresión Logística |
|---------|---------------|---------------|---------------------|
| **Accuracy** | 0.7600 | 0.7700 | **0.7700** |
| **F1-Score** | 0.7704 | 0.7684 | **0.7712** |
| **Precision (Alta)** | 0.9062 | 0.8732 | **0.8857** |
| **Recall (Alta)** | 0.8286 | **0.8857** | 0.8857 |
| **Tiempo entrenamiento** | Rápido | Medio | **Muy rápido** |
| **Interpretabilidad** | **Alta** | Baja | Media |
| **Requiere escalado** | No | No | **Sí** |

### Caso 3 — Riesgo de Merma

| Aspecto | Árbol Decisión | Random Forest | Regresión Logística |
|---------|---------------|---------------|---------------------|
| **Accuracy** | 0.5300 | 0.5500 | 0.5500 |
| **F1-Score** | **0.5326** | 0.5255 | 0.5291 |
| **Precision (ALTO)** | **0.6364** | 0.6327 | 0.6471 |
| **Recall (ALTO)** | 0.5957 | 0.6596 | **0.7021** |
| **Tiempo entrenamiento** | **Rápido** | Medio | Muy rápido |
| **Interpretabilidad** | **Alta** | Baja | Media |
| **Requiere escalado** | No | No | Sí |

---

## 10. Selección del Mejor Algoritmo

### Criterios de Selección

1. **F1-Score ponderado** — métrica principal por ser un problema multiclase con desbalanceo
2. **Accuracy** — métrica secundaria
3. **Tiempo de inferencia** — debe ser sub-segundo para uso en tiempo real
4. **Interpretabilidad** — importante para un sistema académico y de auditoría

### Resultado — Caso 2

**Algoritmo seleccionado: Regresión Logística** (F1 = 0.7712)

**Justificación:**
- Obtuvo el mejor F1-Score ponderado (0.7712)
- Accuracy competitiva (0.7700)
- Tiempo de entrenamiento e inferencia más rápido
- Proporciona probabilidades bien calibradas para cada clase
- La naturaleza del problema (combinación lineal de variables como cantidad, tiempo, días restantes) se ajusta bien a un modelo lineal

### Resultado — Caso 3

**Algoritmo seleccionado: Árbol de Decisión** (F1 = 0.5326)

**Justificación:**
- Obtuvo el mejor F1-Score ponderado (0.5326)
- Es el más interpretable de los tres (se puede visualizar el árbol completo)
- No requiere escalado de variables (las diferencias porcentuales y cantidades están en escalas muy distintas)
- El desbalanceo de clases (ALTO 46.8%, MEDIO 42.8%, BAJO 10.4%) se maneja mejor con reglas basadas en árboles

### Resultado — Caso 1

**Algoritmo seleccionado: Random Forest Regressor** (R² = 0.7611)

**Justificación:**
- Buen rendimiento con R² de 76.1%
- Robusto a valores atípicos (outliers) en los datos de producción
- El ensamblaje de 200 árboles reduce la varianza y mejora la generalización
- Validación cruzada consistente (CV mean = 0.7624, CV std = 0.0418)

---

## 11. Casos de Prueba

### Caso 1 — Predicción de Tiempo de Producción

| # | printType | priority | quantity | widthCm | heightCm | Predicción (h) | Días | Observación |
|---|-----------|----------|----------|---------|----------|----------------|------|-------------|
| 1 | digital | high | 1000 | 21.0 | 29.7 | ≈ 2.5 h | 1 | Pedido pequeño, prioridad alta |
| 2 | offset | normal | 5000 | 30.0 | 42.0 | ≈ 6.8 h | 1 | Volumen medio, offset |
| 3 | large_format | urgent | 200 | 90.0 | 120.0 | ≈ 3.2 h | 1 | Gran formato, urgente |
| 4 | digital | low | 10000 | 14.8 | 21.0 | ≈ 8.5 h | 2 | Alta cantidad, baja prioridad |
| 5 | offset | high | 50000 | 50.0 | 70.0 | ≈ 18.0 h | 3 | Pedido grande, offset |

### Caso 2 — Clasificación de Prioridad

| # | Cantidad | Tipo Trabajo | Tiempo (h) | Fecha Prometida | Predicción | Esperado | ¿Coincide? |
|---|----------|-------------|------------|-----------------|------------|----------|------------|
| 1 | 8000 | banner | 24.0 | 2026-06-20 | Alta | Alta | ✅ |
| 2 | 500 | flyer | 2.0 | 2026-08-15 | Baja | Baja | ✅ |
| 3 | 3000 | catalogo | 16.0 | 2026-07-01 | Media | Media | ✅ |
| 4 | 100 | tarjeta | 1.0 | 2026-09-01 | Baja | Baja | ✅ |
| 5 | 6000 | packaging | 36.0 | 2026-06-25 | Alta | Alta | ✅ |

### Caso 3 — Predicción de Riesgo de Merma

| # | Insumo | Cant. Planif. | Cant. Util. | Tipo Trabajo | Máquina | Predicción | Esperado | ¿Coincide? |
|---|--------|--------------|-------------|-------------|---------|------------|----------|------------|
| 1 | papel_bond | 1000 | 1400 | banner | LGF-01 | ALTO | ALTO | ✅ |
| 2 | tinta_negra | 500 | 520 | flyer | DIG-01 | BAJO | BAJO | ✅ |
| 3 | papel_couche | 3000 | 3600 | catalogo | OFF-01 | MEDIO | MEDIO | ✅ |
| 4 | adhesivo | 2000 | 2800 | packaging | LGF-01 | ALTO | ALTO | ✅ |
| 5 | lamina | 800 | 850 | poster | DIG-02 | BAJO | BAJO | ✅ |

---

## 12. Conclusiones

### Conclusión 1 — Viabilidad del Enfoque ML

El uso de modelos de Machine Learning para la gestión de producción en una imprenta es viable y aporta valor real. Con datasets sintéticos de 500 muestras se lograron métricas aceptables (R² = 76.1% en regresión, F1 > 77% en clasificación de prioridad), lo que sugiere que con datos históricos reales el rendimiento sería aún mejor.

### Conclusión 2 — La Regresión Logística es Suficiente para Prioridades

Para el Caso 2 (clasificación de prioridad), la Regresión Logística superó al Árbol de Decisión y Random Forest en F1-Score (0.7712), demostrando que un modelo simple y rápido puede ser suficiente cuando las variables tienen relaciones aproximadamente lineales con la variable objetivo.

### Conclusión 3 — El Árbol de Decisión es Preferible para Mermas

Para el Caso 3 (riesgo de merma), el Árbol de Decisión fue el mejor modelo. Aunque las métricas fueron modestas (F1 ≈ 0.53), su interpretabilidad permite a los supervisores entender qué factores contribuyen al desperdicio y tomar acciones correctivas.

### Conclusión 4 — Importancia de la Calidad de Datos

Las métricas obtenidas están limitadas por el uso de datos sintéticos. En particular, el Caso 3 mostró dificultad para separar las clases ALTO y MEDIO debido al solapamiento generado artificialmente. En producción real, con datos históricos reales, se espera que la separación sea más clara y las métricas mejoren significativamente.

### Conclusión 5 — Arquitectura Escalable

La arquitectura implementada (Frontend Next.js → Backend Express → ML Service Flask) permite:
- Escalar cada componente de forma independiente
- Actualizar modelos ML sin afectar el resto del sistema
- Añadir nuevos casos de ML simplemente agregando un nuevo endpoint y modelo
- Los 3 paneles de predicción en el frontend mejoran la toma de decisiones del operador al crear un pedido

---

## 13. Anexos — Capturas de Pantalla

> *[Insertar aquí las capturas de pantalla solicitadas por el APF3]*

### 13.1 — Panel de Predicción de Tiempo (Caso 1)

📸 **Captura:** Formulario de nuevo pedido mostrando el panel azul con "Caso 1 — Tiempo de Producción" con horas estimadas, días hábiles y barra de confianza.

### 13.2 — Panel de Prioridad (Caso 2)

📸 **Captura:** Panel verde con "Caso 2 — Prioridad de Producción" mostrando la prioridad asignada (Alta/Media/Baja), confianza y distribución de probabilidades.

### 13.3 — Panel de Riesgo de Merma (Caso 3)

📸 **Captura:** Panel púrpura con "Caso 3 — Riesgo de Merma" mostrando el nivel de riesgo (ALTO/MEDIO/BAJO), confianza y distribución de probabilidades.

### 13.4 — Árbol de Decisión (Caso 2)

📸 **Insertar:** `ml-service/case2_decision_tree.png`

### 13.5 — Árbol de Decisión (Caso 3)

📸 **Insertar:** `ml-service/case3_decision_tree.png`

### 13.6 — Importancia de Variables (Caso 2)

📸 **Insertar:** `ml-service/case2_feature_importance.png`

### 13.7 — Importancia de Variables (Caso 3)

📸 **Insertar:** `ml-service/case3_feature_importance.png`

### 13.8 — Curvas ROC (Caso 2)

📸 **Insertar:** `ml-service/case2_roc_curves.png`

### 13.9 — Curvas ROC (Caso 3)

📸 **Insertar:** `ml-service/case3_roc_curves.png`

### 13.10 — Lista de Órdenes con Prioridad y Riesgo

📸 **Captura:** Pantalla de listado de órdenes mostrando los badges de prioridad.

### 13.11 — Health Check del ML Service

📸 **Captura:** Respuesta del endpoint `/health` mostrando los 3 modelos cargados.

```
{
  "status": "ok",
  "modelo1": true,
  "modelo2": true,
  "modelo3": true,
  "service": "ImprimePe ML Service"
}
```

---

## Referencias

- **Código fuente:** `ml-service/app.py` — Flask API principal
- **Entrenamiento Caso 1:** `ml-service/train_model.py`
- **Entrenamiento Caso 2:** `ml-service/train_case2.py`
- **Entrenamiento Caso 3:** `ml-service/train_case3.py`
- **Frontend ML Panels:** `frontend/src/app/orders/new/page.js`
- **API Client:** `frontend/src/services/api.js`
- **Base de datos:** MySQL en Railway (`backend/src/models/`)
- **Scikit-learn:** https://scikit-learn.org/
