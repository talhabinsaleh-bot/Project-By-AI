# ✨ Gemini Quiz Wizard

Gemini Quiz Wizard is a premium, client-side web application designed to generate highly custom quizzes on any topic or text document using Google's **Gemini 2.5 Flash** model.

Built entirely with modern **HTML5**, **CSS3 (Vanilla)**, and **JavaScript (ES6)**.

![Gemini Quiz Wizard screenshot](./quiz-screenshot.jpg)

---

## 🚀 Live Demo

https://talhabinsaleh.github.io/Project-By-AI/

> You'll need your own free Gemini API key from [Google AI Studio](https://aistudio.google.com/) to use it — see Setting up the API Key below.

---

## 🚀 Key Features

* **Instant Generation:** Powered by `gemini-2.5-flash` for high-speed AI quiz drafting.
* **Custom Context Source:** Paste articles, code files, or textbook passages (up to 10,000 characters) to restrict question drafting specifically to your materials.
* **Flexible Modes:**
* **Practice Mode:** Provides real-time correction, detailed explanations, and notes as you answer each question.
* **Exam Mode:** Traditional timed exam grading. Detailed review, explanation scorecards, and analysis are presented at the end.
* **Configurable Difficulty & Limits:** Custom ranges of 5 to 20 questions across Easy, Medium, or Hard difficulty levels.
* **Responsive, Premium Design:** Sleek, glassmorphic dark interface with animated status indicators, score progress, and responsive layout.
* **Export System:** Save generated quizzes as formatted `.md` (Markdown) or `.json` files.
* **Privacy Minded:** Your Gemini API Key is stored only in your browser's local storage and communicated directly with Google APIs. No backend database or tracking.

---

## 🛠️ How to Run Locally

Since this app is a pure, zero-dependency client-side project, you can serve it easily using Python's built-in HTTP server.

1. Clone the repo and move into it:
```bash
git clone https://github.com/talhabinsaleh/Project-By-AI.git
cd Project-By-AI
```
2. Start a local development server:
```bash
python3 -m http.server 8080
```
3. Open your web browser and navigate to:
```
http://localhost:8080
```

---

## 🔑 Setting up the API Key

1. Visit [Google AI Studio](https://aistudio.google.com/).
2. Create or copy a free API key.
3. Paste the key into the initial setup prompt of the Quiz Wizard.
4. The key will be securely saved in your browser's `localStorage` for future sessions. You can reset it anytime via the **Reset Key** button in the header.

---

## 🔗 Links

- Live demo: https://talhabinsaleh.github.io/Project-By-AI/
- Get a Gemini API key: [Google AI Studio](https://aistudio.google.com/)
- Author: [@talhabinsaleh](https://github.com/talhabinsaleh)
