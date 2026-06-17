# Ejecutar: pip install pandas scikit-learn matplotlib openpyxl
import tkinter as tk
from tkinter import ttk, filedialog, messagebox
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix
from matplotlib.backends.backend_tkagg import FigureCanvasTkAgg, NavigationToolbar2Tk
import matplotlib.pyplot as plt
from datetime import datetime

ARCHIVO = "training_data_case2.csv"

class Ventana:
    def __init__(self, root):
        self.root = root
        self.root.title("Clasificación de Prioridad - ImprimePe")
        self.root.geometry("1100x750")

        # Cargar datos
        self.df = pd.read_csv(ARCHIVO)
        self.modelos = {}
        self.resultados = []

        # Frame superior - tabla de datos
        frame_tabla = ttk.LabelFrame(root, text="Dataset - Prioridad de Producción")
        frame_tabla.pack(fill="both", expand=True, padx=10, pady=5)

        self.tv = ttk.Treeview(frame_tabla, columns=list(self.df.columns), show="headings", height=8)
        for c in self.df.columns:
            self.tv.heading(c, text=c)
            self.tv.column(c, width=110)
        self.tv.pack(fill="both", expand=True, padx=5, pady=5)

        scroll = ttk.Scrollbar(frame_tabla, orient="vertical", command=self.tv.yview)
        scroll.pack(side="right", fill="y")
        self.tv.configure(yscrollcommand=scroll.set)

        for _, r in self.df.iterrows():
            self.tv.insert("", tk.END, values=list(r))

        # Frame botones
        frame_botones = ttk.Frame(root)
        frame_botones.pack(fill="x", padx=10, pady=5)

        ttk.Button(frame_botones, text="Entrenar Modelos", command=self.entrenar).pack(side="left", padx=5)
        ttk.Button(frame_botones, text="Gráficos", command=self.graficos).pack(side="left", padx=5)
        ttk.Button(frame_botones, text="Exportar Excel", command=self.exportar).pack(side="left", padx=5)

        # Frame predicción
        frame_pred = ttk.LabelFrame(root, text="Pronosticar Prioridad")
        frame_pred.pack(fill="x", padx=10, pady=5)

        ttk.Label(frame_pred, text="Cantidad:").grid(row=0, column=0, padx=5, pady=2)
        self.ent_cant = tk.Entry(frame_pred, width=12)
        self.ent_cant.grid(row=0, column=1, padx=5)
        self.ent_cant.insert(0, "5000")

        ttk.Label(frame_pred, text="Tipo trabajo:").grid(row=0, column=2, padx=5)
        self.cmb_tipo = ttk.Combobox(frame_pred, values=['flyer','brochure','banner','poster','catalogo','packaging','tarjeta','libro'], width=12)
        self.cmb_tipo.grid(row=0, column=3, padx=5)
        self.cmb_tipo.set('flyer')

        ttk.Label(frame_pred, text="Material:").grid(row=0, column=4, padx=5)
        self.cmb_mat = ttk.Combobox(frame_pred, values=['bond_80','couche_150','couche_300','kraft','adhesivo','lona'], width=12)
        self.cmb_mat.grid(row=0, column=5, padx=5)
        self.cmb_mat.set('bond_80')

        ttk.Label(frame_pred, text="Máquina:").grid(row=1, column=0, padx=5, pady=2)
        self.cmb_maq = ttk.Combobox(frame_pred, values=['OFF-01','DIG-01','DIG-02','LGF-01','COR-01'], width=12)
        self.cmb_maq.grid(row=1, column=1, padx=5)
        self.cmb_maq.set('DIG-01')

        ttk.Label(frame_pred, text="Tiempo (h):").grid(row=1, column=2, padx=5)
        self.ent_tiempo = tk.Entry(frame_pred, width=12)
        self.ent_tiempo.grid(row=1, column=3, padx=5)
        self.ent_tiempo.insert(0, "8")

        ttk.Label(frame_pred, text="Fecha prometida:").grid(row=1, column=4, padx=5)
        self.ent_fecha = tk.Entry(frame_pred, width=12)
        self.ent_fecha.grid(row=1, column=5, padx=5)
        self.ent_fecha.insert(0, datetime.now().strftime('%Y-%m-%d'))

        ttk.Button(frame_pred, text="Pronosticar", command=self.predecir).grid(row=2, column=0, columnspan=2, pady=5)

        # Tabla resultados predicción
        frame_res = ttk.LabelFrame(root, text="Resultados de Predicción")
        frame_res.pack(fill="both", padx=10, pady=5)

        self.res = ttk.Treeview(frame_res, columns=("Cantidad","Trabajo","Material","Máquina","Tiempo","Prioridad","Confianza"), show="headings", height=5)
        for c in ("Cantidad","Trabajo","Material","Máquina","Tiempo","Prioridad","Confianza"):
            self.res.heading(c, text=c)
            self.res.column(c, width=120)
        self.res.pack(fill="x", padx=5, pady=5)

        # Label métricas
        self.lbl = tk.Label(root, justify="left", font=("Consolas", 10), bg="#f0f0f0", relief="sunken")
        self.lbl.pack(fill="x", padx=10, pady=5)

    def preparar_datos(self):
        df = self.df.copy()
        # Codificar categóricas
        le_tipo = LabelEncoder()
        le_mat = LabelEncoder()
        le_maq = LabelEncoder()
        df['tipo_trabajo_enc'] = le_tipo.fit_transform(df['tipo_trabajo'])
        df['tipo_material_enc'] = le_mat.fit_transform(df['tipo_material'])
        df['maquina_utilizada_enc'] = le_maq.fit_transform(df['maquina_utilizada'])

        # Fecha a días restantes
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
            'X_train': X_train, 'X_test': X_test,
            'y_train': y_train, 'y_test': y_test,
            'X_train_s': X_train_s, 'X_test_s': X_test_s,
            'le_tipo': le_tipo, 'le_mat': le_mat, 'le_maq': le_maq, 'le_y': le_y,
            'scaler': scaler,
            'classes': le_y.classes_
        }

    def entrenar(self):
        dp = self.preparar_datos()
        X_train, X_test = dp['X_train'], dp['X_test']
        y_train, y_test = dp['y_train'], dp['y_test']
        X_train_s, X_test_s = dp['X_train_s'], dp['X_test_s']
        classes = dp['classes']

        # Árbol de Decisión
        dt = DecisionTreeClassifier(max_depth=6, random_state=42)
        dt.fit(X_train, y_train)
        y_pred_dt = dt.predict(X_test)

        # Random Forest
        rf = RandomForestClassifier(n_estimators=200, max_depth=10, random_state=42, n_jobs=-1)
        rf.fit(X_train, y_train)
        y_pred_rf = rf.predict(X_test)

        # Regresión Logística
        lr = LogisticRegression(max_iter=1000, random_state=42)
        lr.fit(X_train_s, y_train)
        y_pred_lr = lr.predict(X_test_s)

        self.modelos = {
            'Árbol Decisión': {'modelo': dt, 'pred': y_pred_dt, 'use_scaler': False},
            'Random Forest': {'modelo': rf, 'pred': y_pred_rf, 'use_scaler': False},
            'Reg. Logística': {'modelo': lr, 'pred': y_pred_lr, 'use_scaler': True}
        }
        self.dp = dp

        # Mostrar métricas
        texto = f"{'='*60}\n"
        texto += f"  COMPARACIÓN DE ALGORITMOS - Prioridad de Producción\n"
        texto += f"{'='*60}\n"
        texto += f"{'Algoritmo':<20} {'Accuracy':<10} {'Precision':<10} {'Recall':<10} {'F1':<10}\n"
        texto += f"{'-'*60}\n"

        mejor_f1 = 0
        mejor_nombre = ''
        self.resultados = []

        for nombre, info in self.modelos.items():
            y_pred = info['pred']
            acc = accuracy_score(y_test, y_pred)
            prec = precision_score(y_test, y_pred, average='weighted', zero_division=0)
            rec = recall_score(y_test, y_pred, average='weighted', zero_division=0)
            f1 = f1_score(y_test, y_pred, average='weighted', zero_division=0)

            texto += f"{nombre:<20} {acc:<10.4f} {prec:<10.4f} {rec:<10.4f} {f1:<10.4f}\n"

            self.resultados.append({
                'Algoritmo': nombre, 'Accuracy': acc, 'Precision': prec,
                'Recall': rec, 'F1': f1
            })

            if f1 > mejor_f1:
                mejor_f1 = f1
                mejor_nombre = nombre

        texto += f"{'-'*60}\n"
        texto += f"  MEJOR: {mejor_nombre} (F1={mejor_f1:.4f})\n"

        # Overfitting check (como el profe)
        for nombre, info in self.modelos.items():
            y_pred_train = info['modelo'].predict(X_train if not info['use_scaler'] else X_train_s)
            atr = accuracy_score(y_train, y_pred_train)
            ate = accuracy_score(y_test, info['pred'])
            diff = abs(atr - ate)
            estado = "OK" if diff < 0.08 else "⚠️ Posible overfitting"
            texto += f"  {nombre:<18} Train={atr:.3f} Test={ate:.3f} Diff={diff:.3f} → {estado}\n"

        self.lbl.config(text=texto)
        messagebox.showinfo("Entrenamiento", f"Modelos entrenados.\nMejor: {mejor_nombre}")

    def predecir(self):
        if not self.modelos:
            messagebox.showwarning("Aviso", "Primero entrena los modelos.")
            return

        try:
            cant = float(self.ent_cant.get())
            tipo_t = self.cmb_tipo.get()
            tipo_m = self.cmb_mat.get()
            maq = self.cmb_maq.get()
            tiempo = float(self.ent_tiempo.get())
            fecha = self.ent_fecha.get()

            # Codificar
            tipo_t_enc = self.dp['le_tipo'].transform([tipo_t])[0]
            tipo_m_enc = self.dp['le_mat'].transform([tipo_m])[0]
            maq_enc = self.dp['le_maq'].transform([maq])[0]
            dias_rest = (datetime.strptime(fecha, '%Y-%m-%d') - datetime.now()).days

            features = np.array([[cant, tipo_t_enc, tipo_m_enc, maq_enc, tiempo, dias_rest]])

            # Usar el mejor modelo (Regresión Logística)
            mejor_nombre = max(self.resultados, key=lambda r: r['F1'])['Algoritmo']
            info = self.modelos[mejor_nombre]

            if info['use_scaler']:
                features = self.dp['scaler'].transform(features)

            pred = int(info['modelo'].predict(features)[0])
            prioridad = self.dp['classes'][pred]

            probas = info['modelo'].predict_proba(features)[0]
            confianza = round(max(probas) * 100, 1)

            self.res.insert("", 0, values=(
                int(cant), tipo_t, tipo_m, maq, f"{tiempo}h",
                prioridad, f"{confianza}%"
            ))

        except Exception as e:
            messagebox.showerror("Error", str(e))

    def graficos(self):
        if not self.modelos:
            messagebox.showwarning("Aviso", "Primero entrena los modelos.")
            return

        w = tk.Toplevel(self.root)
        w.title("Gráficos - Importancia de Variables")
        w.geometry("700x600")

        notebook = ttk.Notebook(w)
        notebook.pack(fill="both", expand=True)

        # Pestaña 1: Importancia (Random Forest)
        tab1 = ttk.Frame(notebook)
        notebook.add(tab1, text="Importancia de Variables")
        fig1 = plt.Figure(figsize=(6, 4))
        ax1 = fig1.add_subplot(111)
        rf = self.modelos['Random Forest']['modelo']
        nombres = ['Cantidad','Tipo Trabajo','Tipo Material','Máquina','Tiempo (h)','Días Restantes']
        importancias = rf.feature_importances_
        ax1.barh(nombres, importancias, color='steelblue')
        ax1.set_xlabel('Importancia')
        ax1.set_title('Importancia de Variables - Random Forest')
        c1 = FigureCanvasTkAgg(fig1, tab1)
        c1.draw()
        c1.get_tk_widget().pack(fill="both", expand=True)

        # Pestaña 2: Matriz de Confusión
        tab2 = ttk.Frame(notebook)
        notebook.add(tab2, text("Matriz de Confusión"))
        fig2, axes = plt.subplots(1, 3, figsize=(10, 3))
        classes = self.dp['classes']
        for ax, (nombre, info) in zip(axes, self.modelos.items()):
            cm = confusion_matrix(self.dp['y_test'], info['pred'])
            im = ax.imshow(cm, cmap='Blues')
            ax.set_title(nombre, fontsize=8)
            ax.set_xticks(range(len(classes)))
            ax.set_yticks(range(len(classes)))
            ax.set_xticklabels(classes, fontsize=7)
            ax.set_yticklabels(classes, fontsize=7)
            for i in range(len(classes)):
                for j in range(len(classes)):
                    ax.text(j, i, cm[i,j], ha='center', va='center', fontsize=8)
        plt.tight_layout()
        c2 = FigureCanvasTkAgg(fig2, tab2)
        c2.draw()
        c2.get_tk_widget().pack(fill="both", expand=True)

        # Pestaña 3: Curva ROC
        tab3 = ttk.Frame(notebook)
        notebook.add(tab3, text("Curva ROC"))
        fig3 = plt.Figure(figsize=(7, 5))
        ax3 = fig3.add_subplot(111)
        from sklearn.metrics import roc_curve, auc
        from sklearn.preprocessing import label_binarize
        y_test_bin = label_binarize(self.dp['y_test'], classes=range(len(classes)))
        colores = ['blue','green','red']
        for idx, (nombre, info) in enumerate(self.modelos.items()):
            y_score = info['modelo'].predict_proba(
                self.dp['X_test_s'] if info['use_scaler'] else self.dp['X_test']
            )
            for i, cls_name in enumerate(classes):
                fpr, tpr, _ = roc_curve(y_test_bin[:, i], y_score[:, i])
                roc_auc = auc(fpr, tpr)
                ax3.plot(fpr, tpr, label=f'{nombre} ({cls_name}) AUC={roc_auc:.2f}', 
                         color=colores[idx], alpha=0.7)
        ax3.plot([0,1],[0,1],'k--')
        ax3.set_xlabel('Falsos Positivos')
        ax3.set_ylabel('Verdaderos Positivos')
        ax3.set_title('Curvas ROC')
        ax3.legend(fontsize=7)
        plt.tight_layout()
        c3 = FigureCanvasTkAgg(fig3, tab3)
        c3.draw()
        c3.get_tk_widget().pack(fill="both", expand=True)

        # Pestaña 4: Árbol de Decisión
        tab4 = ttk.Frame(notebook)
        notebook.add(tab4, text("Árbol de Decisión"))
        fig4 = plt.Figure(figsize=(12, 6))
        ax4 = fig4.add_subplot(111)
        from sklearn.tree import plot_tree
        nombres_feat = ['Cantidad','Tipo Trabajo','Tipo Material','Máquina','Tiempo (h)','Días Restantes']
        plot_tree(self.modelos['Árbol Decisión']['modelo'], 
                  feature_names=nombres_feat, class_names=list(classes),
                  filled=True, ax=ax4, fontsize=7)
        plt.tight_layout()
        c4 = FigureCanvasTkAgg(fig4, tab4)
        c4.draw()
        c4.get_tk_widget().pack(fill="both", expand=True)

    def exportar(self):
        ruta = filedialog.asksaveasfilename(defaultextension=".xlsx", filetypes=[("Excel","*.xlsx")])
        if ruta:
            # Exportar predicciones realizadas
            datos = [self.res.item(i)["values"] for i in self.res.get_children()]
            if datos:
                df_pred = pd.DataFrame(datos, columns=["Cantidad","Trabajo","Material","Máquina","Tiempo","Prioridad","Confianza"])
                df_pred.to_excel(ruta, index=False)
                messagebox.showinfo("Exportar", f"Exportado a {ruta}")
            else:
                # Exportar dataset completo + métricas
                with pd.ExcelWriter(ruta) as writer:
                    self.df.to_excel(writer, sheet_name='Dataset', index=False)
                    df_metrics = pd.DataFrame(self.resultados)
                    df_metrics.to_excel(writer, sheet_name='Métricas', index=False)
                messagebox.showinfo("Exportar", f"Dataset y métricas exportados a {ruta}")

root = tk.Tk()
Ventana(root)
root.mainloop()
