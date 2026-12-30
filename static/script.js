(() => {
  "use strict";

  const MAX_LENGTH = 2000;

  const form = document.getElementById("note-form");
  const noteInput = document.getElementById("note-input");
  const saveButton = document.getElementById("save-button");
  const charCount = document.getElementById("char-count");
  const feedbackMessage = document.getElementById("feedback-message");

  const searchInput = document.getElementById("search-input");
  const refreshButton = document.getElementById("refresh-button");
  const retryButton = document.getElementById("retry-button");

  const headerNoteCount = document.getElementById("header-note-count");
  const noteCountLabel = document.getElementById("note-count-label");

  const loadingState = document.getElementById("loading-state");
  const notesList = document.getElementById("notes-list");
  const emptyState = document.getElementById("empty-state");
  const emptyTitle = document.getElementById("empty-title");
  const emptyDescription = document.getElementById("empty-description");
  const errorState = document.getElementById("error-state");
  const errorDescription = document.getElementById("error-description");

  let allNotes = [];
  let feedbackTimer = null;

  const dateFormatter = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  function formatTimestamp(isoString) {
    if (!isoString) return "";
    const parsed = new Date(isoString);
    if (Number.isNaN(parsed.getTime())) {
      return isoString;
    }
    return dateFormatter.format(parsed);
  }

  function updateCounts(total, visible) {
    const totalText = total === 1 ? "1 note" : `${total} notes`;
    headerNoteCount.textContent = totalText;

    if (visible !== undefined && visible !== total) {
      noteCountLabel.textContent = `Showing ${visible} of ${total}`;
    } else {
      noteCountLabel.textContent = totalText;
    }
  }

  function updateCharCount() {
    const length = noteInput.value.length;
    charCount.textContent = `${length} / ${MAX_LENGTH}`;
    charCount.classList.toggle("near-limit", length >= MAX_LENGTH - 150);
  }

  function createIcon(type) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    if (type === "success") {
      const circle = document.createElementNS(svgNS, "circle");
      circle.setAttribute("cx", "12");
      circle.setAttribute("cy", "12");
      circle.setAttribute("r", "10");
      const check = document.createElementNS(svgNS, "path");
      check.setAttribute("d", "m9 12 2 2 4-4");
      svg.append(circle, check);
    } else {
      const circle = document.createElementNS(svgNS, "circle");
      circle.setAttribute("cx", "12");
      circle.setAttribute("cy", "12");
      circle.setAttribute("r", "10");
      const line = document.createElementNS(svgNS, "line");
      line.setAttribute("x1", "12");
      line.setAttribute("y1", "8");
      line.setAttribute("x2", "12");
      line.setAttribute("y2", "12");
      const dot = document.createElementNS(svgNS, "line");
      dot.setAttribute("x1", "12");
      dot.setAttribute("y1", "16");
      dot.setAttribute("x2", "12.01");
      dot.setAttribute("y2", "16");
      svg.append(circle, line, dot);
    }

    return svg;
  }

  function showFeedback(message, type) {
    if (feedbackTimer) {
      window.clearTimeout(feedbackTimer);
      feedbackTimer = null;
    }

    feedbackMessage.className = `feedback ${type === "success" ? "is-success" : "is-error"}`;
    feedbackMessage.textContent = "";

    const textSpan = document.createElement("span");
    textSpan.textContent = message;

    feedbackMessage.append(createIcon(type), textSpan);
    feedbackMessage.hidden = false;
    noteInput.setAttribute("aria-invalid", type === "error" ? "true" : "false");

    if (type === "success") {
      feedbackTimer = window.setTimeout(() => {
        clearFeedback();
      }, 3500);
    }
  }

  function clearFeedback() {
    if (feedbackTimer) {
      window.clearTimeout(feedbackTimer);
      feedbackTimer = null;
    }
    feedbackMessage.hidden = true;
    feedbackMessage.textContent = "";
    noteInput.setAttribute("aria-invalid", "false");
  }

  function showViewState(state) {
    loadingState.hidden = state !== "loading";
    notesList.hidden = state !== "list";
    emptyState.hidden = state !== "empty";
    errorState.hidden = state !== "error";
  }

  function renderNotes(newestId = null) {
    const query = searchInput.value.trim().toLowerCase();
    const filteredNotes = query
      ? allNotes.filter((note) => note.text.toLowerCase().includes(query))
      : allNotes;

    updateCounts(allNotes.length, filteredNotes.length);

    if (allNotes.length === 0) {
      emptyTitle.textContent = "No notes saved yet";
      emptyDescription.textContent =
        "Write your first note on the left and select Save Note to store it in SQLite.";
      showViewState("empty");
      return;
    }

    if (filteredNotes.length === 0) {
      emptyTitle.textContent = "No matching notes";
      emptyDescription.textContent = `No notes matched "${searchInput.value.trim()}". Clear the filter to see all saved notes.`;
      showViewState("empty");
      return;
    }

    const fragment = document.createDocumentFragment();

    for (const note of filteredNotes) {
      const item = document.createElement("li");
      item.className = "note-item";
      if (newestId !== null && note.id === newestId) {
        item.classList.add("is-new");
      }

      const meta = document.createElement("div");
      meta.className = "note-meta";

      const idSpan = document.createElement("span");
      idSpan.className = "note-id tabular-nums";
      idSpan.textContent = `Note #${note.id}`;

      const sep = document.createElement("span");
      sep.className = "separator";
      sep.setAttribute("aria-hidden", "true");
      sep.textContent = "·";

      const timeEl = document.createElement("time");
      timeEl.dateTime = note.created_at;
      timeEl.textContent = formatTimestamp(note.created_at);

      meta.append(idSpan, sep, timeEl);

      const body = document.createElement("p");
      body.className = "note-body";
      body.textContent = note.text;

      item.append(meta, body);
      fragment.appendChild(item);
    }

    notesList.textContent = "";
    notesList.appendChild(fragment);
    showViewState("list");
  }

  async function loadNotes({ showLoading = false } = {}) {
    if (showLoading) {
      showViewState("loading");
    }

    refreshButton.disabled = true;

    try {
      const response = await fetch("/notes", {
        method: "GET",
        headers: { Accept: "application/json" },
      });

      if (!response.ok) {
        let message = "The server returned an unexpected error.";
        try {
          const errData = await response.json();
          if (errData && typeof errData.error === "string") {
            message = errData.error;
          }
        } catch {
          // Keep default fallback error message.
        }
        throw new Error(message);
      }

      const data = await response.json();
      allNotes = Array.isArray(data) ? data : [];
      renderNotes();
    } catch (error) {
      errorDescription.textContent =
        error instanceof Error && error.message
          ? error.message
          : "Please verify the Flask server is running and try again.";
      headerNoteCount.textContent = "Unavailable";
      showViewState("error");
    } finally {
      refreshButton.disabled = false;
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    try {
      const response = await fetch("/notes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ text: noteInput.value }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const message =
          data && typeof data.error === "string"
            ? data.error
            : "Could not save note. Please try again.";
        showFeedback(message, "error");
        noteInput.focus();
        return;
      }

      noteInput.value = "";
      updateCharCount();
      showFeedback("Note saved.", "success");

      // Refresh from server to guarantee SQLite source of truth and newest-first order.
      const savedId = typeof data.id === "number" ? data.id : null;
      await loadNotes();
      if (savedId !== null) {
        const inserted = notesList.querySelector(".note-item");
        if (inserted) {
          inserted.classList.add("is-new");
        }
      }
      noteInput.focus();
    } catch {
      showFeedback(
        "Unable to reach the server. Check that Flask is running and try again.",
        "error"
      );
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Save Note";
    }
  }

  form.addEventListener("submit", handleSubmit);

  noteInput.addEventListener("input", () => {
    updateCharCount();
    if (!feedbackMessage.hidden && feedbackMessage.classList.contains("is-error")) {
      clearFeedback();
    }
  });

  noteInput.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      if (!saveButton.disabled) {
        form.requestSubmit();
      }
    }
  });

  searchInput.addEventListener("input", () => {
    if (errorState.hidden && loadingState.hidden) {
      renderNotes();
    }
  });

  refreshButton.addEventListener("click", () => {
    loadNotes({ showLoading: true });
  });

  retryButton.addEventListener("click", () => {
    loadNotes({ showLoading: true });
  });

  updateCharCount();
  loadNotes({ showLoading: true });
})();
