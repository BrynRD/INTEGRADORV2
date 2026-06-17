# =============================================================================
# demo_profesor.py  —  Demo tipo "la del profe" pero con los 3 casos ML
# Corresponde exactamente a los 3 paneles que ves en la web.
# Ejecutar: pip install pandas scikit-learn matplotlib openpyxl
# =============================================================================

import matplotlib
matplotlib.use('TkAgg')
import tkinter as tk
from tkinter import ttk, filedialog, messagebox
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier, plot_tree
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    confusion_matrix, mean_absolute_error, r2_score,
    roc_curve, auc
)
from sklearn.preprocessing import label_binarize
from matplotlib.backends.backend_tkagg import FigureCanvasTkAgg
import matplotlib.pyplot as plt
from datetime import datetime

# =============================================================================
# Datasets
# =============================================================================
ARCHIVOS = {
    'Caso 1 - Tiempo Producción': 'training_data.csv',
    'Caso 2 - Prioridad':          'training_data_case2.csv',
    'Caso 3 - Riesgo Merma':       'training_data_case3.csv'
}

class App:
    def __init__(self, root):
        self.root = root
        self.root.title("ImprimePe - Demo ML (3 Casos)")
        self.root.geometry("1200x850")

        # Notebook con pestañas: 1 por caso + Resultados globales
        self.notebook = ttk.Notebook(root)
        self.notebook.pack(fill="both", expand=True, padx=5, pady=5)

        self.casos = {}
        for i, (nombre, archivo) in enumerate(ARCHIVOS.items()):
            caso = MarcoCaso(self.notebook, nombre, archivo, i+1)
            self.notebook.add(caso, text=f"  {nombre}  ")
            self.casos[nombre] = caso

        # Pestaña de resultados globales
        self.tab_global = ttk.Frame(self.notebook)
        self.notebook.add(self.tab_global, text="  Resultados Globales  ")
        self.crear_pestania_global()

    def crear_pestania_global(self):
        frame = self.tab_global
        ttk.Button(frame, text="Comparar todos los modelos", command=self.mostrar_comparacion).pack(pady=10)

        self.txt_global = tk.Text(frame, height=30, font=("Consolas", 9))
        self.txt_global.pack(fill="both", expand=True, padx=10, pady=5)

        scroll = ttk.Scrollbar(frame, orient="vertical", command=self.txt_global.yview)
        scroll.pack(side="right", fill="y")
        self.txt_global.configure(yscrollcommand=scroll.set)

    def mostrar_comparacion(self):
        texto = []
        texto.append("=" * 80)
        texto.append("  COMPARACIÓN GLOBAL — 3 CASOS DE MACHINE LEARNING")
        texto.append("=" * 80)

        for nombre, caso in self.casos.items():
            if not caso.resultados:
                texto.append(f"\n⚠️  {nombre}: Primero haz clic en 'Entrenar' en su pestaña.")
                continue

            texto.append(f"\n{'─'*60}")
            texto.append(f"  {nombre}")
            texto.append(f"{'─'*60}")
            texto.append(f"{'Algoritmo':<20} {'Accuracy':<10} {'Precision':<10} {'Recall':<10} {'F1':<10}")
            texto.append(f"{'─'*60}")

            for r in caso.resultados:
                texto.append(f"{r['Algoritmo']:<20} {r['Accuracy']:<10.4f} {r['Precision']:<10.4f} {r['Recall']:<10.4f} {r['F1']:<10.4f}")

            texto.append(f"{'─'*60}")
            mejor = max(caso.resultados, key=lambda x: x['F1'])
            texto.append(f"  ✅ Mejor: {mejor['Algoritmo']} (F1={mejor['F1']:.4f})")

        texto.append(f"\n{'='*80}")
        texto.append("  CONCLUSIONES")
        texto.append(f"{'='*80}")
        texto.append("  1. La arquitectura web + ML permite predicciones en tiempo real.")
        texto.append("  2. Cada caso usa el mejor algoritmo según sus datos.")
        texto.append("  3. Regresión Logística funciona mejor para prioridades (lineal).")
        texto.append("  4. Árbol de Decisión es mejor para mermas (interpretable).")
        texto.append("  5. Random Forest es robusto para regresión (tiempo).")

        self.txt_global.delete(1.0, tk.END)
        self.txt_global.insert(1.0, "\n".join(texto))


# =============================================================================
# Marco de cada caso (pestaña)
# =============================================================================
class MarcoCaso(ttk.Frame):
    def __init__(self, parent, titulo, archivo, num_caso):
        super().__init__(parent)
        self.titulo = titulo
        self.archivo = archivo
        self.num_caso = num_caso
        self.modelos = {}
        self.resultados = []
        self.dp = None

        # Cargar datos
        try:
            self.df = pd.read_csv(archivo)
        except FileNotFoundError:
            self.df = None
            ttk.Label(self, text=f"⚠️ Archivo no encontrado: {archivo}", foreground="red").pack(pady=20)
            return

        self.paned = ttk.PanedWindow(self, orient="horizontal")
        self.paned.pack(fill="both", expand=True)

        # ── Panel izquierdo: datos + botones ──
        izq = ttk.Frame(self.paned)
        self.paned.add(izq, weight=1)

        ttk.Label(izq, text=f"📊 {titulo}", font=("Arial", 11, "bold")).pack(anchor="w", padx=10, pady=5)

        # Tabla de datos
        frame_tabla = ttk.Frame(izq)
        frame_tabla.pack(fill="both", expand=True, padx=10)

        cols = list(self.df.columns)
        self.tv = ttk.Treeview(frame_tabla, columns=cols, show="headings", height=6)
        for c in cols:
            self.tv.heading(c, text=c)
            self.tv.column(c, width=90)
        self.tv.pack(fill="both", expand=True)
        scroll = ttk.Scrollbar(frame_tabla, orient="vertical", command=self.tv.yview)
        scroll.pack(side="right", fill="y")
        self.tv.configure(yscrollcommand=scroll.set)
        for _, r in self.df.head(50).iterrows():
            self.tv.insert("", tk.END, values=list(r))
        ttk.Label(izq, text=f"Total: {len(self.df)} registros | Mostrando 50").pack(anchor="w", padx=10)

        # Botones
        frame_btn = ttk.Frame(izq)
        frame_btn.pack(fill="x", padx=10, pady=5)
        ttk.Button(frame_btn, text="🔧 Entrenar Modelos", command=self.entrenar).pack(side="left", padx=2)
        ttk.Button(frame_btn, text="📈 Gráficos", command=self.graficos).pack(side="left", padx=2)
        ttk.Button(frame_btn, text="📤 Exportar Excel", command=self.exportar).pack(side="left", padx=2)
        ttk.Button(frame_btn, text="🧹 Limpiar", command=self.limpiar_pred).pack(side="left", padx=2)

        # Métricas
        self.lbl_metrics = tk.Label(izq, justify="left", font=("Consolas", 9), bg="#f5f5f5", anchor="nw")
        self.lbl_metrics.pack(fill="x", padx=10, pady=5)

        # ── Panel derecho: predicción ──
        der = ttk.Frame(self.paned)
        self.paned.add(der, weight=1)

        ttk.Label(der, text="🔮 Pronosticar", font=("Arial", 11, "bold")).pack(anchor="w", padx=10, pady=5)

        frame_inputs = ttk.Frame(der)
        frame_inputs.pack(fill="x", padx=10)

        self.inputs = {}
        # Definir inputs según el caso
        if num_caso == 1:
            campos = [
                ('printType', 'Tipo impresión', ['digital','offset','large_format','mixed']),
                ('priority', 'Prioridad', ['low','normal','high','urgent']),
                ('quantity', 'Cantidad', None),
                ('widthCm', 'Ancho (cm)', None),
                ('heightCm', 'Alto (cm)', None),
                ('paperType', 'Tipo papel', ['none','bond_80','couche_150','couche_300','kraft','adhesivo','lona']),
                ('finishing', 'Acabado', ['none','gloss_lamination','matte_lamination','uv_varnish','binding','fold','die_cut'])
            ]
        elif num_caso == 2:
            campos = [
                ('cantidad_unidades', 'Cantidad', None),
                ('tipo_trabajo', 'Tipo trabajo', ['flyer','brochure','banner','poster','catalogo','packaging','tarjeta','libro']),
                ('tipo_material', 'Material', ['bond_80','couche_150','couche_300','kraft','adhesivo','lona']),
                ('maquina_utilizada', 'Máquina', ['OFF-01','DIG-01','DIG-02','LGF-01','COR-01']),
                ('tiempo_total_h', 'Tiempo (h)', None),
                ('fecha_prometida', 'Fecha prometida', None)
            ]
        else:  # caso 3
            campos = [
                ('tipo_insumo', 'Tipo insumo', ['papel_bond','papel_couche','lona','tinta_negra','tinta_color','adhesivo','lamina']),
                ('cantidad_planificada', 'Cant. planif.', None),
                ('cantidad_utilizada', 'Cant. utilizada', None),
                ('tipo_trabajo', 'Tipo trabajo', ['flyer','brochure','banner','poster','catalogo','packaging','tarjeta','libro']),
                ('tipo_material', 'Material', ['bond_80','couche_150','couche_300','kraft','adhesivo','lona']),
                ('maquina_utilizada', 'Máquina', ['OFF-01','DIG-01','DIG-02','LGF-01','COR-01']),
                ('operario_asignado', 'Operario', ['OP-001','OP-002','OP-003','OP-004','OP-005'])
            ]

        row = 0
        for key, label, opciones in campos:
            ttk.Label(frame_inputs, text=f"{label}:").grid(row=row, column=0, sticky="w", padx=2, pady=1)
            if opciones:
                w = ttk.Combobox(frame_inputs, values=opciones, width=14)
                w.set(opciones[0])
            else:
                w = tk.Entry(frame_inputs, width=16)
                w.insert(0, "100" if "cant" in key or "quantity" in key else
                           "8" if "tiempo" in key or "time" in key else
                           "21" if "width" in key else
                           "29.7" if "height" in key else
                           datetime.now().strftime('%Y-%m-%d') if "fecha" in key else
                           "110")
            w.grid(row=row, column=1, padx=2, pady=1)
            self.inputs[key] = w
            row += 1

        ttk.Button(frame_inputs, text="🔮 Predecir", command=self.predecir).grid(row=row, column=0, columnspan=2, pady=10)

        # Resultados predicción
        ttk.Label(der, text="Resultados:").pack(anchor="w", padx=10)
        self.res = ttk.Treeview(der, columns=("Variable","Valor"), show="headings", height=10)
        self.res.heading("Variable", text="Variable")
        self.res.heading("Valor", text="Valor")
        self.res.column("Variable", width=120)
        self.res.column("Valor", width=200)
        self.res.pack(fill="x", padx=10, pady=5)

    # ────────────────────────────────────────────────────────────────
    # ENTRENAR
    # ────────────────────────────────────────────────────────────────
    def entrenar(self):
        if self.df is None:
            return

        dp = self._preparar_datos()
        if dp is None:
            return
        self.dp = dp

        X_train, X_test = dp['X_train'], dp['X_test']
        y_train, y_test = dp['y_train'], dp['y_test']
        X_train_s, X_test_s = dp['X_train_s'], dp['X_test_s']
        classes = dp['classes']

        # Entrenar 3 modelos
        modelos = {}

        if self.num_caso == 1:
            # Regresión
            rf = RandomForestRegressor(n_estimators=200, max_depth=10, random_state=42, n_jobs=-1)
            rf.fit(X_train, y_train)
            y_pred = rf.predict(X_test)
            mae = mean_absolute_error(y_test, y_pred)
            r2 = r2_score(y_test, y_pred)
            self.modelos = {'Random Forest': {'modelo': rf, 'pred': y_pred, 'use_scaler': False}}
            texto = f"Random Forest Regressor\n"
            texto += f"MAE: {mae:.4f}\n"
            texto += f"R²: {r2:.4f}\n"
            texto += f"R² Train: {r2_score(y_train, rf.predict(X_train)):.4f}\n"
            texto += f"Overfitting: {'✅' if abs(r2 - r2_score(y_train, rf.predict(X_train))) < 0.08 else '⚠️'}"
            self.lbl_metrics.config(text=texto)
            self.resultados = [{'Algoritmo': 'Random Forest', 'Accuracy': r2, 'Precision': 0, 'Recall': 0, 'F1': r2}]
            messagebox.showinfo("Entrenamiento", f"Random Forest entrenado.\nR²: {r2:.4f}")
            return

        # Clasificación
        dt = DecisionTreeClassifier(max_depth=6, random_state=42)
        dt.fit(X_train, y_train)
        y_pred_dt = dt.predict(X_test)

        rf = RandomForestClassifier(n_estimators=200, max_depth=10, random_state=42, n_jobs=-1)
        rf.fit(X_train, y_train)
        y_pred_rf = rf.predict(X_test)

        lr = LogisticRegression(max_iter=1000, random_state=42)
        lr.fit(X_train_s, y_train)
        y_pred_lr = lr.predict(X_test_s)

        self.modelos = {
            'Árbol Decisión': {'modelo': dt, 'pred': y_pred_dt, 'use_scaler': False},
            'Random Forest':  {'modelo': rf, 'pred': y_pred_rf, 'use_scaler': False},
            'Reg. Logística': {'modelo': lr, 'pred': y_pred_lr, 'use_scaler': True}
        }

        texto = f"{'='*50}\n"
        texto += f"  {self.titulo}\n"
        texto += f"{'='*50}\n"
        texto += f"{'Algoritmo':<18} {'Acc':<8} {'Prec':<8} {'Rec':<8} {'F1':<8}\n"
        texto += f"{'-'*50}\n"

        self.resultados = []
        for nombre, info in self.modelos.items():
            yp = info['pred']
            acc = accuracy_score(y_test, yp)
            prec = precision_score(y_test, yp, average='weighted', zero_division=0)
            rec = recall_score(y_test, yp, average='weighted', zero_division=0)
            f1 = f1_score(y_test, yp, average='weighted', zero_division=0)
            texto += f"{nombre:<18} {acc:<8.4f} {prec:<8.4f} {rec:<8.4f} {f1:<8.4f}\n"
            self.resultados.append({'Algoritmo': nombre, 'Accuracy': acc, 'Precision': prec, 'Recall': rec, 'F1': f1})

        # Overfitting check
        texto += f"{'-'*50}\n"
        for nombre, info in self.modelos.items():
            ypt = info['modelo'].predict(X_train if not info['use_scaler'] else X_train_s)
            atr = accuracy_score(y_train, ypt)
            ate = accuracy_score(y_test, info['pred'])
            diff = abs(atr - ate)
            est = "✅" if diff < 0.08 else "⚠️"
            texto += f"{nombre:<18} Train={atr:.3f} Test={ate:.3f} Diff={diff:.3f} {est}\n"

        mejor = max(self.resultados, key=lambda x: x['F1'])
        texto += f"\n✅ Mejor: {mejor['Algoritmo']} (F1={mejor['F1']:.4f})"

        self.lbl_metrics.config(text=texto)
        messagebox.showinfo("Entrenamiento", f"3 modelos entrenados.\nMejor: {mejor['Algoritmo']}")

    def _preparar_datos(self):
        df = self.df.copy()

        if self.num_caso == 1:
            from sklearn.preprocessing import LabelEncoder
            le_pt = LabelEncoder()
            le_pr = LabelEncoder()
            le_pa = LabelEncoder()
            le_fi = LabelEncoder()
            df['print_type_enc'] = le_pt.fit_transform(df['print_type'])
            df['priority_enc'] = le_pr.fit_transform(df['priority'])
            df['paper_type_enc'] = le_pa.fit_transform(df['paper_type'])
            df['finishing_enc'] = le_fi.fit_transform(df['finishing'])
            df['area_m2'] = (df['width_cm'] * df['height_cm']) / 10000
            feature_cols = ['print_type_enc','priority_enc','paper_type_enc','finishing_enc','quantity','width_cm','height_cm','area_m2']
            X = df[feature_cols]
            y = df['actual_hours']
            X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
            return {
                'X_train': X_train, 'X_test': X_test, 'y_train': y_train, 'y_test': y_test,
                'X_train_s': X_train, 'X_test_s': X_test, 'classes': None
            }

        if self.num_caso == 2:
            le_tipo = LabelEncoder()
            le_mat = LabelEncoder()
            le_maq = LabelEncoder()
            df['tipo_trabajo_enc'] = le_tipo.fit_transform(df['tipo_trabajo'])
            df['tipo_material_enc'] = le_mat.fit_transform(df['tipo_material'])
            df['maquina_utilizada_enc'] = le_maq.fit_transform(df['maquina_utilizada'])
            hoy = datetime.now()
            df['dias_restantes'] = df['fecha_prometida'].apply(lambda x: (datetime.strptime(x, '%Y-%m-%d') - hoy).days)
            X = df[['cantidad_unidades','tipo_trabajo_enc','tipo_material_enc','maquina_utilizada_enc','tiempo_total_h','dias_restantes']]
            y = df['prioridad_produccion']
            le_y = LabelEncoder()
            y_enc = le_y.fit_transform(y)
            X_train, X_test, y_train, y_test = train_test_split(X, y_enc, test_size=0.2, random_state=42, stratify=y_enc)
            scaler = StandardScaler()
            X_train_s = scaler.fit_transform(X_train)
            X_test_s = scaler.transform(X_test)
            return {
                'X_train': X_train, 'X_test': X_test, 'y_train': y_train, 'y_test': y_test,
                'X_train_s': X_train_s, 'X_test_s': X_test_s,
                'le_y': le_y, 'classes': le_y.classes_,
                'encoders': {'tipo_trabajo': le_tipo, 'tipo_material': le_mat, 'maquina_utilizada': le_maq},
                'scaler': scaler
            }

        # Caso 3
        le_ins = LabelEncoder()
        le_tr = LabelEncoder()
        le_mat = LabelEncoder()
        le_maq = LabelEncoder()
        le_op = LabelEncoder()
        df['tipo_insumo_enc'] = le_ins.fit_transform(df['tipo_insumo'])
        df['tipo_trabajo_enc'] = le_tr.fit_transform(df['tipo_trabajo'])
        df['tipo_material_enc'] = le_mat.fit_transform(df['tipo_material'])
        df['maquina_utilizada_enc'] = le_maq.fit_transform(df['maquina_utilizada'])
        df['operario_asignado_enc'] = le_op.fit_transform(df['operario_asignado'])
        df['diff_pct'] = ((df['cantidad_utilizada'] - df['cantidad_planificada']) / df['cantidad_planificada']).clip(0, 2)
        X = df[['tipo_insumo_enc','cantidad_planificada','cantidad_utilizada','tipo_trabajo_enc','tipo_material_enc','maquina_utilizada_enc','operario_asignado_enc','diff_pct']]
        y = df['riesgo_merma']
        le_y = LabelEncoder()
        y_enc = le_y.fit_transform(y)
        X_train, X_test, y_train, y_test = train_test_split(X, y_enc, test_size=0.2, random_state=42, stratify=y_enc)
        scaler = StandardScaler()
        X_train_s = scaler.fit_transform(X_train)
        X_test_s = scaler.transform(X_test)
        return {
            'X_train': X_train, 'X_test': X_test, 'y_train': y_train, 'y_test': y_test,
            'X_train_s': X_train_s, 'X_test_s': X_test_s,
            'le_y': le_y, 'classes': le_y.classes_,
            'encoders': {'tipo_insumo': le_ins, 'tipo_trabajo': le_tr, 'tipo_material': le_mat,
                         'maquina_utilizada': le_maq, 'operario_asignado': le_op},
            'scaler': scaler
        }

    # ────────────────────────────────────────────────────────────────
    # PREDECIR
    # ────────────────────────────────────────────────────────────────
    def predecir(self):
        if self.dp is None:
            messagebox.showwarning("Aviso", "Primero entrena los modelos en esta pestaña.")
            return

        try:
            if self.num_caso == 1:
                print_type = self.inputs['printType'].get()
                priority = self.inputs['priority'].get()
                quantity = float(self.inputs['quantity'].get())
                width = float(self.inputs['widthCm'].get())
                height = float(self.inputs['heightCm'].get())
                paper = self.inputs['paperType'].get()
                finishing = self.inputs['finishing'].get()
                area = (width * height) / 10000

                le_pt = LabelEncoder().fit(self.df['print_type'])
                le_pr = LabelEncoder().fit(self.df['priority'])
                le_pa = LabelEncoder().fit(self.df['paper_type'])
                le_fi = LabelEncoder().fit(self.df['finishing'])

                feats = np.array([[
                    self._safe(le_pt, print_type),
                    self._safe(le_pr, priority),
                    self._safe(le_pa, paper),
                    self._safe(le_fi, finishing),
                    quantity, width, height, area
                ]])
                modelo = self.modelos.get('Random Forest', {}).get('modelo')
                if modelo is None:
                    # Reentrenar rápido
                    rf = RandomForestRegressor(n_estimators=200, max_depth=10, random_state=42)
                    X = self.dp['X_train']
                    y = self.dp['y_train']
                    rf.fit(X, y)
                    modelo = rf
                pred = float(modelo.predict(feats)[0])
                pred = max(0.5, round(pred, 1))
                dias = max(1, int(np.ceil(pred / 8)))
                self.res.insert("", tk.END, values=("Tiempo estimado", f"{pred} horas"))
                self.res.insert("", tk.END, values=("Días hábiles", f"{dias} días"))
                return

            # Caso 2 o 3: construir features
            if self.num_caso == 2:
                cant = float(self.inputs['cantidad_unidades'].get())
                tipo_t = self.inputs['tipo_trabajo'].get()
                tipo_m = self.inputs['tipo_material'].get()
                maq = self.inputs['maquina_utilizada'].get()
                tiempo = float(self.inputs['tiempo_total_h'].get())
                fecha = self.inputs['fecha_prometida'].get()
                dias_rest = (datetime.strptime(fecha, '%Y-%m-%d') - datetime.now()).days
                enc = self.dp['encoders']
                feats = np.array([[cant,
                    self._safe(enc['tipo_trabajo'], tipo_t),
                    self._safe(enc['tipo_material'], tipo_m),
                    self._safe(enc['maquina_utilizada'], maq),
                    tiempo, dias_rest]])
            else:  # caso 3
                tipo_i = self.inputs['tipo_insumo'].get()
                cant_p = float(self.inputs['cantidad_planificada'].get())
                cant_u = float(self.inputs['cantidad_utilizada'].get())
                tipo_t = self.inputs['tipo_trabajo'].get()
                tipo_m = self.inputs['tipo_material'].get()
                maq = self.inputs['maquina_utilizada'].get()
                op = self.inputs['operario_asignado'].get()
                diff = max(0, min(2, (cant_u - cant_p) / cant_p))
                enc = self.dp['encoders']
                feats = np.array([[
                    self._safe(enc['tipo_insumo'], tipo_i),
                    cant_p, cant_u,
                    self._safe(enc['tipo_trabajo'], tipo_t),
                    self._safe(enc['tipo_material'], tipo_m),
                    self._safe(enc['maquina_utilizada'], maq),
                    self._safe(enc['operario_asignado'], op),
                    diff]])

            # Clasificación: usar mejor modelo
            mejor = max(self.resultados, key=lambda x: x['F1'])['Algoritmo']
            info = self.modelos[mejor]
            if info['use_scaler']:
                feats = self.dp['scaler'].transform(feats)
            pred = int(info['modelo'].predict(feats)[0])
            label = self.dp['classes'][pred]
            probas = info['modelo'].predict_proba(feats)[0]
            conf = round(max(probas) * 100, 1)

            self.res.delete(*self.res.get_children())
            var_name = "Prioridad" if self.num_caso == 2 else "Riesgo"
            self.res.insert("", tk.END, values=(var_name, label))
            self.res.insert("", tk.END, values=("Confianza", f"{conf}%"))
            for cls, prob in zip(self.dp['classes'], probas):
                self.res.insert("", tk.END, values=(f"P({cls})", f"{prob*100:.1f}%"))
            self.res.insert("", tk.END, values=("Algoritmo", mejor))

        except Exception as e:
            messagebox.showerror("Error", str(e))

    def _safe(self, encoder, value, default=0):
        try:
            return int(encoder.transform([value])[0])
        except:
            return default

    # ────────────────────────────────────────────────────────────────
    # GRÁFICOS
    # ────────────────────────────────────────────────────────────────
    def graficos(self):
        if not self.modelos:
            messagebox.showwarning("Aviso", "Primero haz clic en '🔧 Entrenar Modelos'.")
            return

        try:
            nombre_archivo = f"grafico_caso{self.num_caso}.png"

            if self.num_caso == 1:
                fig = plt.Figure(figsize=(8, 5))
                ax = fig.add_subplot(111)
                rf = self.modelos.get('Random Forest', {}).get('modelo')
                if rf and hasattr(rf, 'feature_importances_'):
                    nombres = ['TipoImp','Prioridad','Papel','Acabado','Cantidad','Ancho','Alto','Area']
                    ax.bar(nombres, rf.feature_importances_)
                    ax.set_title('Importancia de Variables - Random Forest')
                    ax.tick_params(axis='x', rotation=45)
                fig.savefig(nombre_archivo, dpi=100)
                messagebox.showinfo("Gráfico", f"Guardado como:\n{nombre_archivo}\n\nÁbrelo en el explorador.")
                return

            classes = self.dp['classes']

            # Matriz de Confusión
            fig = plt.Figure(figsize=(7, 5))
            ax = fig.add_subplot(111)
            mejor_nombre = max(self.resultados, key=lambda r: r['F1'])['Algoritmo']
            mejor_info = self.modelos[mejor_nombre]
            cm = confusion_matrix(self.dp['y_test'], mejor_info['pred'])
            ax.imshow(cm, cmap='Blues')
            ax.set_title(f'Matriz de Confusión - {mejor_nombre} (mejor)')
            ax.set_xticks(range(len(classes)))
            ax.set_yticks(range(len(classes)))
            ax.set_xticklabels(classes)
            ax.set_yticklabels(classes)
            for i in range(len(classes)):
                for j in range(len(classes)):
                    ax.text(j, i, cm[i,j], ha='center', va='center')
            fig.tight_layout()
            fig.savefig(nombre_archivo, dpi=100)
            messagebox.showinfo("Gráfico", f"Guardado como:\n{nombre_archivo}\n\nÁbrelo en el explorador de archivos.")
        except Exception as e:
            messagebox.showerror("Error", f"Error al generar gráficos:\n{e}")

    # ────────────────────────────────────────────────────────────────
    # EXPORTAR
    # ────────────────────────────────────────────────────────────────
    def exportar(self):
        ruta = filedialog.asksaveasfilename(defaultextension=".xlsx", filetypes=[("Excel","*.xlsx")])
        if not ruta:
            return
        datos = [self.res.item(i)["values"] for i in self.res.get_children()]
        with pd.ExcelWriter(ruta) as writer:
            self.df.to_excel(writer, sheet_name='Dataset', index=False)
            if datos:
                cols = [self.res.heading(c)["text"] for c in self.res["columns"]]
                pd.DataFrame(datos, columns=cols).to_excel(writer, sheet_name='Predicciones', index=False)
            if self.resultados:
                pd.DataFrame(self.resultados).to_excel(writer, sheet_name='Métricas', index=False)
        messagebox.showinfo("Exportar", f"Exportado a {ruta}")

    def limpiar_pred(self):
        self.res.delete(*self.res.get_children())


# =============================================================================
# MAIN
# =============================================================================
if __name__ == '__main__':
    root = tk.Tk()
    App(root)
    root.mainloop()
