# AGENTS.md

## 🎯 Purpose
This document defines how AI agents (e.g., Codex) should interact with this repository.
The goal is to ensure consistent, reliable, and safe code modifications and testing.

---

## 🧠 General Principles
- Always understand the codebase before making changes
- Prefer minimal, incremental changes over large refactors
- Do not introduce unnecessary dependencies
- Follow existing project structure and conventions
- Prioritize reliability over speed

---

## 📦 Project Structure Awareness
- Frontend: (e.g., React + Vite)
- Backend: (e.g., FastAPI / Spring Boot)
- Database: PostgreSQL
- Deployment: Docker / local server / cloud

Agents must:
- Identify affected modules before editing
- Avoid modifying unrelated files
- Keep frontend/backend boundaries clear

---

## 🧪 Testing Rules

### General
- Always write tests for new or modified logic
- Prefer existing testing frameworks (do NOT introduce new ones unless necessary)
- Tests must reflect real user behavior, not only mocked logic

---

### Frontend Changes
After modifying frontend code, ALWAYS run:

```bash
npm run lint
npm run test