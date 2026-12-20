# Protected Quiz Visual Verification

The active-quiz confirmation dialog renders clearly on desktop with a dimmed quiz background, destination-specific copy, and distinct teal “Keep taking quiz” and red “Stop and grade now” actions. At mobile width, the dialog remains readable, uses a comfortable stacked button layout, and keeps the destructive action visually prominent without clipping or horizontal overflow.

The stopped-results state was also verified at desktop and mobile widths using the current quiz data. It clearly states that the quiz was stopped early, reports the score against answered questions, preserves the quiz total in the message, and shows unanswered questions in the detailed review list. The results card actions remain usable on mobile.

Temporary query previews used for visual verification are removed from the production implementation.
