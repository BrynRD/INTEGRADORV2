# Cómo ejecutar ImprimePe

## 1. Backend (Express + MySQL)

```powershell
cd backend
npm install        # solo la primera vez
npm run dev        # http://localhost:3000
```

- API: `http://localhost:3000/api`
- Docs Swagger: `http://localhost:3000/api/docs`

## 2. Frontend (Next.js)

```powershell
cd frontend
npm install             # solo la primera vez
npm run dev             # http://localhost:5173
```

- Dashboard: `http://localhost:5173`

## 3. ML Service (Flask)

```powershell
pip install flask flask-cors scikit-learn pandas numpy
python ml-service/app.py    # http://localhost:5000
```

- Health: `http://localhost:5000/health`
- Predecir: `POST http://localhost:5000/predict`

## Orden de arranque

1. MySQL (XAMPP) — puerto 3306
2. Backend — puerto 3000
3. ML Service — puerto 5000
4. Frontend — puerto 5173

## Usuarios por defecto

| Email | Password | Rol |
|---|---|---|
| `admin@imprimepe.pe` | `Admin123!` | admin |
| `supervisor@imprimepe.pe` | `Admin123!` | supervisor |
