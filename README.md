
  # Digital Closet App UI

  This is a code bundle for Digital Closet App UI. The original project is available at https://www.figma.com/design/gSxKP70ljNNdj9dCCWg03M/Digital-Closet-App-UI.

  ## Running the code

  Frontend:

  1. Run `npm i` to install the dependencies.
  2. Run `npm run dev` to start the Vite development server.

  Backend:

  1. Create a Python environment if needed.
  2. Run `pip install -r backend/requirements.txt`.
  3. Run `uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000`.

  Notes:

  - The frontend proxies `/api` requests to `http://127.0.0.1:8000`.
  - Data is persisted in `backend/closet_plus.db`.
  
