# CareerNova – AI Career Companion Agent

**An AI-powered career development platform for internship matching, resume improvement, skill-gap analysis, and interview preparation.**

CareerNova is a full-stack web application developed as part of **Infosys Springboard 7.0 – Batch 4 (AI Domain)**. It aims to help students and job seekers manage their career preparation in one place with the support of Artificial Intelligence.

The platform combines resume analysis, career guidance, internship recommendations, skill development suggestions, and interview preparation to make the job-search process easier and more organized.

---

## 1. Project Objectives

- Provide personalized career guidance based on a user's profile, education, and skills.
- Analyze uploaded resumes and extract important information.
- Help users improve their resumes and make them more ATS-friendly.
- Identify skill gaps and suggest areas for improvement.
- Recommend relevant internships and job opportunities.
- Support technical and HR interview preparation using AI.
- Provide learning suggestions and preparation roadmaps.
- Help users organize and track their career development activities.

## 2. Key Features

### User Authentication and Profile Management
- User registration and login.
- Secure authentication using JWT.
- Profile management to maintain career-related information.

### Resume Parser
- Upload resumes in PDF and DOCX formats.
- Extract details such as skills, education, experience, and projects.
- Uses a hybrid parsing approach combining Regex and AI-based parsing.
- Gemini API integration for LLM-based resume parsing.
- Regex-based fallback when the Gemini API is unavailable.

### Resume Analysis and Improvement
- Analyze resume content.
- Provide an ATS score.
- Identify areas that need improvement.
- Suggest improvements to resume sections.

### Resume and CV Builder
- Create and customize professional resumes.
- Manage resume sections.
- Export resumes in PDF and DOCX formats.

### Internship and Job Matching
- Identify opportunities relevant to the user's skills and profile.
- Support personalized internship and job recommendations.
- Help users explore suitable career opportunities.

### Skill Gap Analysis
- Identify missing or weak skills.
- Compare existing skills with target-role requirements.
- Suggest learning areas and improvement roadmaps.

### Interview Preparation
- Generate interview questions based on the selected role.
- Provide technical and HR interview preparation.
- Support mock interview practice.
- Offer AI-based feedback and preparation guidance.

### AI Career Assistant
- Provide career-related guidance through an AI-powered assistant.
- Answer questions related to resumes, skills, internships, and career preparation.
- Use Gemini API for AI-generated responses.

### Document-Based Question Answering
- Upload supported PDF and DOCX documents.
- Ask questions based on uploaded content.
- Receive AI-generated answers using document context.

### Application Tracking
- Organize internship and job application details.
- Track application progress.
- Help users manage their applications in one place.

## 3. Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React 18, Vite |
| Styling | Tailwind CSS |
| Programming Language | JavaScript, Python |
| Backend Framework | FastAPI |
| AI Integration | Google Gemini API |
| Database | SQLite (default), PostgreSQL (optional) |
| ORM | SQLAlchemy |
| Data Validation | Pydantic |
| Authentication | JWT (HS256) |
| Password Security | bcrypt, Passlib |
| Resume Processing | Regex, LLM-based parsing |
| Document Processing | pdfplumber, PyPDF, python-docx |
| PDF Generation | ReportLab |
| API Server | Uvicorn |
| Testing | Pytest, HTTPX |
| Version Control | Git and GitHub |
| Development Tools | Visual Studio Code, Antigravity |

## 4. System Architecture

CareerNova follows a full-stack architecture in which the React frontend communicates with the FastAPI backend through API endpoints.

**Application Workflow**

1. The user registers or logs in to CareerNova.
2. The user provides profile information or uploads a resume.
3. The frontend sends the required information to the FastAPI backend.
4. The backend processes the request and interacts with the database.
5. For AI-related tasks, the backend integrates with the Gemini API.
6. The processed results and AI-generated responses are returned to the frontend.
7. The user views the results and continues their career preparation.

**Architecture Overview**

```text
             USER
               |
               v
       React Frontend
        (Vite + Tailwind)
               |
               v
        FastAPI Backend
               |
       +-------+--------+
       |       |        |
       v       v        v
   Database  Gemini   Document
  (SQLite /   API     Processing
 PostgreSQL)
       |
       v
  User and Career Data
```

## 5. Project Structure

```text
CareerNova/
│
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── main.py
│   ├── config.py
│   ├── database.py
│   ├── models.py
│   ├── schemas.py
│   ├── auth.py
│   ├── start.py
│   │
│   ├── parsers/
│   │   └── Resume parsing modules
│   │
│   ├── routers/
│   │   └── API route handlers
│   │
│   └── uploads/
│       └── resumes/
│
├── src/
│   ├── components/
│   ├── context/
│   ├── pages/
│   └── services/
│       └── api.js
│
├── scripts/
│   └── init_db.sql
│
├── setup_check.py
├── start_backend.bat
├── start_frontend.bat
├── package.json
├── package-lock.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── index.html
└── README.md
```

## 6. Prerequisites

Install the following software before running the project:

| Software | Recommended Version |
|---|---|
| Python | 3.11 or 3.12 |
| Node.js | 20 LTS |
| npm | Included with Node.js |
| PostgreSQL | 15 or 16 (optional) |
| Git | Latest version |

**Note:** SQLite is configured as the default database, so PostgreSQL is not required for the basic local setup.

## 7. Installation and Setup

### Step 1: Clone the Repository

```bash
git clone https://github.com/Deepthi0301/CareerNova.git
```

Move into the project folder:

```bash
cd CareerNova
```

### Step 2: Check the Environment

Run the setup checker:

```bash
python setup_check.py
```

Resolve any reported setup issues before continuing.

### Step 3: Configure Environment Variables

Create the environment file:

```bash
copy backend\.env.example backend\.env
```

Open `backend/.env` and configure the required values.

Important configuration variables include:

```env
GEMINI_API_KEY=your_gemini_api_key
SECRET_KEY=your_secret_key
DATABASE_URL=your_database_url
```

SQLite is used by default. Refer to `backend/.env.example` for the actual default configuration and other available settings.

To generate a secure secret key:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

### Step 4: Create the Resume Upload Folder

From the project root, run:

```bash
mkdir backend\uploads\resumes
```

### Step 5: Install Backend Dependencies

```bash
cd backend
python -m pip install -r requirements.txt
cd ..
```

### Step 6: Install Frontend Dependencies

```bash
npm install
```

### Step 7: Start the Backend

Open a terminal and run:

```bash
cd backend
python start.py
```

The FastAPI backend runs on port `8000`.

### Step 8: Start the Frontend

Open another terminal in the project root and run:

```bash
npm run dev
```

The React frontend runs on:

```text
http://localhost:5173/
```

### Step 9: Open CareerNova

Open the frontend URL in your browser:

**http://localhost:5173/**

Keep both backend and frontend terminals running while using the application.

## 8. Windows Launcher Scripts

You can also use the batch files available in the project root.

| File | Purpose |
|---|---|
| `start_backend.bat` | Starts the FastAPI backend |
| `start_frontend.bat` | Starts the React frontend |

Both applications need to run simultaneously.

## 9. AI Integration

CareerNova integrates the **Google Gemini API** to support AI-powered functionality.

The AI integration is intended to assist with:
- Resume parsing and information extraction.
- Career-related questions and guidance.
- Skill improvement suggestions.
- Internship and job preparation.
- Interview questions and feedback.
- Document-based question answering.

The resume parser also supports Regex-based extraction as a fallback when the Gemini API is not configured or available.

To enable Gemini-based functionality, add your API key to `backend/.env`:

```env
GEMINI_API_KEY=your_gemini_api_key
```

Get an API key from [Google AI Studio](https://aistudio.google.com/app/apikey).

**Important:** Never upload your actual API key or `.env` file to GitHub.

## 10. Database

CareerNova uses SQLAlchemy for database operations.

Supported database options:

- **SQLite:** Default database for local development.
- **PostgreSQL:** Optional database configuration for a more production-oriented setup.

The database stores application data such as user information and other supported career-related records.

## 11. Testing

The project includes testing support using:

- Pytest for backend testing.
- HTTPX and FastAPI TestClient for API testing.
- ESLint for frontend code-quality checks.
- Vite build process for frontend build validation.

Run the backend tests from the backend directory:

```bash
cd backend
pytest
```

Run the frontend build from the project root:

```bash
npm run build
```

## 12. Security

CareerNova uses the following security-related mechanisms:

- JWT-based authentication.
- Password hashing using bcrypt and Passlib.
- Environment variables for sensitive configuration.
- Backend request validation using Pydantic.
- Separation of frontend and backend responsibilities.

Do not commit API keys, database passwords, secret keys, or personal resume uploads to the repository.

## 13. Future Enhancements

Possible improvements include:

- Expanding the internship and job opportunity database.
- Improving recommendation accuracy.
- Adding more role-specific interview practice.
- Enhancing AI feedback and career guidance.
- Adding more learning resources and career roadmaps.
- Completing cloud deployment and production configuration.

## 14. Project Information

| Detail | Information |
|---|---|
| Project Name | CareerNova |
| Project Title | AI Career Companion Agent for Internship Matching and Interview Preparation |
| Program | Infosys Springboard 7.0 |
| Batch | Batch 4 |
| Domain | Artificial Intelligence |
| Methodology | Agile |
| Repository | [GitHub – CareerNova](https://github.com/Deepthi0301/CareerNova) |


---

## Author
Ravipati Sri Sai Deepthi
**Developed as part of Infosys Springboard 7.0 – Batch 4 (AI Domain).**

**GitHub Repository:**  
https://github.com/Deepthi0301/CareerNova

---

*CareerNova – Building a smarter path from learning to career opportunities.*
