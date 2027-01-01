# Daily intelligence

Open Copilot. The upper panel works independently of the optional cloud chat.
Briefing uses today's device clock even when a different planner date is selected.
Reminders refresh on screen while this view is open. No push service is added.

## Quick plan

Enter up to six English tasks, one per line. Specify tomorrow on every line
for a tomorrow batch. Use 9 am or 14:30 and a whole number of minutes or hours.
The default length is 30 minutes. Review the date, time, category and duration.
If a slot is taken, the preview can offer a later one. Untimed entries stay
unscheduled until you assign them. Apply writes through the existing planner.
Discard leaves the workspace unchanged. Changes to the underlying days or a
time that has passed require a fresh preview.

Plan open slots works on today's unfinished untimed tasks from 08:00 to 21:00.
It prioritises starred tasks and focus work, prefers ten-minute gaps and uses
the busiest recorded focus hour when available. It leaves timed blocks alone.
This is a greedy suggestion and may leave tasks without a slot.

## Interpretation and privacy

The existing local naive Bayes classifier uses labelled examples. Parsing and
coaching use rules. No LLM, model download or API key is needed. Browser speech
recognition is optional and may send audio to the browser provider. Use typed
input if you want to avoid that. Read aloud uses browser speech synthesis.

Patterns totals recorded focus time in local hourly buckets for 28 days,
including today. At least three distinct focus days are needed. More minutes
in a particular hour do not prove better performance. Goals estimates the
finish date from linked steps completed in 28 days. It assumes equal steps
and a constant rate, requires at least two completions, and falls back to
the task date for older records without completion timestamps. Future dates
are ignored for completed work. Habit suggestions use the closest unfinished
target. The journal, focus history and goal records are read only here.

## Phase 17.1 — Review plan

Use the checkbox beside a task to include or exclude it. Edit the title, start,
duration or category of a new task before applying. For existing tasks from
Plan open slots, only the proposed time and selection are editable.
The timeline includes existing appointments. A blank start is unscheduled.
Only checked rows are applied. Previewing again replaces the draft.

Follow-up commands use row numbers and 24-hour time. Examples include
"Move 2 to 14:30", "Skip 1" and "Include 1". Sinhala equivalents are
"මාරු කරන්න 2 14:30", "ඉවත් කරන්න 1" and "එක් කරන්න 1".
Use Sinhala Quick plan with a structured phrase like "හෙට 09:00 විනාඩි 45 පාඩම් කරන්න".
Check the suggested category, especially for Sinhala titles. Classification
still uses the existing labels. The language switch covers Quick plan and
dictation. The briefing, validation messages and some controls remain English.

The moving bars indicate that recognition is listening. They do not measure
microphone volume. Dictation depends on browser support and may use a remote service.
The animated orb respects reduced motion. No new service or data migration is required.
