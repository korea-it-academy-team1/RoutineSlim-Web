import { apiRequest } from "../../../shared/api/apiClient";

export function getSavingsSummary() {
  return apiRequest("/api/v1/savings/summary");
}

export function saveGoal(form, tasks, goal, { automatic = false } = {}) {
  return apiRequest("/api/v1/goals" + (form.id ? "/" + form.id : ""), {
    method: form.id ? "PUT" : "POST",
    body: {
      title: form.title.trim(),
      month: form.month,
      target: Number(form.target),
      ...(automatic && { automatic: true }),
      tasks,
      completed: tasks.map((task) => {
        const index = goal?.tasks?.indexOf(task) ?? -1;
        return index >= 0 ? Boolean(goal.completed?.[index]) : false;
      }),
    },
  });
}

export function saveSavingEntry(goal, entry) {
  return apiRequest(
    entry.id ? `/api/v1/savings-entries/${entry.id}` : `/api/v1/goals/${goal.id}/savings`,
    {
      method: entry.id ? "PUT" : "POST",
      body: { title: entry.title.trim(), amount: Number(entry.amount), date: entry.date },
    },
  );
}

export function updateGoalTasks(goal, completed, tasks = goal.tasks) {
  return apiRequest("/api/v1/goals/" + goal.id, {
    method: "PUT",
    body: { ...goal, tasks, completed },
  });
}

export function deleteSavingEntry(id) {
  return apiRequest("/api/v1/savings-entries/" + id, { method: "DELETE" });
}

export function deleteGoal(goal) {
  return apiRequest("/api/v1/goals/" + goal.id, { method: "DELETE" });
}

export function getGoalPath(month) {
  return "/api/v1/goals?month=" + month;
}
