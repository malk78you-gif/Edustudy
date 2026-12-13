import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = ""https://pumvrnhwolunxcyicibc.supabase.co;
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_VVMdo3YnbIPqJXtNr1Mtzw_0PtMN7Tl";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const examForm = document.getElementById("exam-form");
const studentNameInput = document.getElementById("student-name");
const topicFilterSelect = document.getElementById("topic-filter");
const questionsContainer = document.getElementById("questions-container");
const questionCountEl = document.getElementById("question-count");
const answeredCountEl = document.getElementById("answered-count");
const submitBtn = document.getElementById("submit-btn");
const resetBtn = document.getElementById("reset-btn");
const resultBox = document.getElementById("result-box");

let allQuestions = [];
let visibleQuestions = [];

function escapeHtml(text) {
  const span = document.createElement("span");
  span.textContent = text ?? "";
  return span.innerHTML;
}

function updateAnsweredCounter() {
  let answered = 0;
  for (const q of visibleQuestions) {
    if (examForm.querySelector(`input[name="q_${q.id}"]:checked`)) {
      answered += 1;
    }
  }
  questionCountEl.textContent = `${visibleQuestions.length} ${visibleQuestions.length === 1 ? "question" : "questions"} shown`;
  answeredCountEl.textContent = `${answered} of ${visibleQuestions.length} answered`;
}

function populateTopicFilter(questions) {
  const currentValue = topicFilterSelect.value;
  const topics = [...new Set(questions.map((q) => q.topic).filter(Boolean))].sort();

  topicFilterSelect.innerHTML = `<option value="ALL">All Topics</option>`;
  for (const topic of topics) {
    const option = document.createElement("option");
    option.value = topic;
    option.textContent = topic;
    topicFilterSelect.appendChild(option);
  }

  if ([...topicFilterSelect.options].some((opt) => opt.value === currentValue)) {
    topicFilterSelect.value = currentValue;
  }
}

function renderQuestions() {
  const selectedTopic = topicFilterSelect.value;
  visibleQuestions =
    selectedTopic === "ALL"
      ? allQuestions
      : allQuestions.filter((q) => q.topic === selectedTopic);

  if (visibleQuestions.length === 0) {
    questionsContainer.innerHTML = `<p class="status-message">No questions available for this topic.</p>`;
    submitBtn.disabled = true;
    updateAnsweredCounter();
    return;
  }

  questionsContainer.innerHTML = visibleQuestions
    .map(
      (q, idx) => `
      <fieldset class="question-card">
        <span class="topic-tag">${escapeHtml(q.topic)}</span>
        <p class="question-prompt">${idx + 1}. ${escapeHtml(q.question_text)}</p>
        <div class="options-list">
          ${["A", "B", "C", "D"]
            .map((letter) => {
              const optionValue = q[`option_${letter.toLowerCase()}`];
              return `
                <label class="option-item">
                  <input type="radio" name="q_${q.id}" value="${letter}" />
                  <span><strong>${letter}.</strong> ${escapeHtml(optionValue)}</span>
                </label>
              `;
            })
            .join("")}
        </div>
      </fieldset>
    `
    )
    .join("");

  submitBtn.disabled = false;
  updateAnsweredCounter();
}

function showResult(message, isError = false) {
  resultBox.classList.remove("hidden", "success", "error");
  resultBox.classList.add(isError ? "error" : "success");
  resultBox.textContent = message;
}

async function loadQuestions() {
  const { data, error } = await supabase
    .from("english_questions")
    .select("id, topic, question_text, option_a, option_b, option_c, option_d, correct_option")
    .order("id", { ascending: true });

  if (error) {
    questionsContainer.innerHTML = "";
    showResult(`Could not load questions: ${error.message}`, true);
    submitBtn.disabled = true;
    return;
  }

  allQuestions = data ?? [];
  populateTopicFilter(allQuestions);
  renderQuestions();
}

topicFilterSelect.addEventListener("change", () => {
  resultBox.classList.add("hidden");
  resetBtn.classList.add("hidden");
  renderQuestions();
});

questionsContainer.addEventListener("change", (event) => {
  if (event.target.matches('input[type="radio"]')) {
    updateAnsweredCounter();
  }
});

examForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const studentName = studentNameInput.value.trim();
  if (!studentName) {
    showResult("Please enter your student name before submitting.", true);
    studentNameInput.focus();
    return;
  }

  const unanswered = visibleQuestions.filter(
    (q) => !examForm.querySelector(`input[name="q_${q.id}"]:checked`)
  );
  if (unanswered.length > 0) {
    showResult(`Please answer all ${visibleQuestions.length} shown questions before submitting.`, true);
    return;
  }

  submitBtn.disabled = true;

  let score = 0;
  for (const q of visibleQuestions) {
    const checked = examForm.querySelector(`input[name="q_${q.id}"]:checked`);
    if (checked && checked.value === q.correct_option) {
      score += 1;
    }
  }

  const totalQuestions = visibleQuestions.length;
  const { error } = await supabase.from("exam_submissions").insert({
    student_name: studentName,
    score,
    total_questions: totalQuestions,
  });

  if (error) {
    showResult(`Failed to save your exam submission: ${error.message}`, true);
    submitBtn.disabled = false;
    return;
  }

  const percentage = Math.round((score / totalQuestions) * 100);
  showResult(
    `${studentName}, you scored ${score} / ${totalQuestions} (${percentage}%). Your result has been saved to Supabase.`
  );
  resetBtn.classList.remove("hidden");
});

resetBtn.addEventListener("click", () => {
  examForm.reset();
  resultBox.classList.add("hidden");
  resetBtn.classList.add("hidden");
  renderQuestions();
});

loadQuestions();
