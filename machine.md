Casos de Machine Learning para ImprimePe S.A.C.
CASO 1: PREDICCIÓN DE TIEMPOS DE PRODUCCIÓN
1. Problema de Negocio
Actualmente los plazos de entrega se estiman utilizando únicamente la experiencia del personal, sin considerar de manera sistemática las características técnicas de cada pedido.

Esto genera:
• Retrasos en las entregas.
• Promesas de entrega poco precisas.
• Disminución de la satisfacción del cliente.

2. Objetivo Estratégico
Incrementar la precisión de las estimaciones de tiempo de producción en un 20%.

3. KPI Asociado
KPI: Precisión de Predicción del Tiempo de Producción

Fórmula:
(1 - Error Absoluto Medio / Tiempo Real Promedio) × 100

4. Problema de Machine Learning
Queremos predecir:
¿Cuántas horas tomará fabricar un pedido?

5. Variable Objetivo
TiempoProduccion

Valor: Tiempo total de producción en horas.

Campo BD:
tiempo_total_h (Tabla: Tiempos_Produccion)

Esta será la variable Y.

6. Variables Predictoras
tipo_trabajo, tipo_material, gramaje, dimensiones_cm, cantidad_unidades, acabado, num_colores y maquina_utilizada.

7. Algoritmo de Machine Learning
XGBoost Regressor

8. Diseño del Dataset
tipo_trabajo | tipo_material | gramaje | dimensiones_cm | cantidad_unidades | acabado | num_colores | maquina_utilizada | tiempo_total_h
CASO 2: OPTIMIZACIÓN DE LA SECUENCIA DE PRODUCCIÓN
1. Problema de Negocio
La programación manual provoca cambios constantes en la secuencia de trabajos, ocasionando cuellos de botella y tiempos muertos en las máquinas.

2. Objetivo Estratégico
Reducir en 25% el tiempo promedio de espera de los pedidos.

3. KPI Asociado
KPI: Tiempo Promedio en Cola

Fórmula:
Tiempo total de espera / Número de pedidos

4. Problema de Machine Learning
Queremos determinar:
¿Cuál es el orden óptimo de procesamiento de los pedidos?

5. Variable Objetivo
PrioridadProduccion

Valores:
Alta, Media y Baja.

Esta será la variable Y.

6. Variables Predictoras
cantidad_unidades, tipo_trabajo, tipo_material, maquina_utilizada, tiempo_total_h y fecha_prometida.

7. Algoritmo de Machine Learning
Algoritmo Genético (Genetic Algorithm)

8. Diseño del Dataset
cantidad_unidades | tipo_trabajo | tipo_material | maquina_utilizada | tiempo_total_h | fecha_prometida | prioridad_produccion
CASO 3: PREDICCIÓN DE MERMAS Y DESPERDICIOS
1. Problema de Negocio
La empresa presenta altos niveles de desperdicio de papel, lonas y tintas debido a errores operativos y una deficiente planificación de la producción.

2. Objetivo Estratégico
Reducir el porcentaje de merma de materiales en un 30%.

3. KPI Asociado
KPI: Porcentaje de Merma de Materiales

Fórmula:
(Material desperdiciado / Material utilizado) × 100

4. Problema de Machine Learning
Queremos predecir:
¿Un pedido tiene alto riesgo de generar merma?

5. Variable Objetivo
RiesgoMerma

ALTO: Alta probabilidad de desperdicio
MEDIO: Riesgo moderado
BAJO: Riesgo reducido

6. Variables Predictoras
tipo_insumo, cantidad_planificada, cantidad_utilizada, tipo_trabajo, tipo_material, maquina_utilizada y operario_asignado.

7. Algoritmo de Machine Learning
Random Forest Classifier

8. Diseño del Dataset
tipo_insumo | cantidad_planificada | cantidad_utilizada | tipo_trabajo | tipo_material | maquina_utilizada | operario_asignado | riesgo_merma
