/** @format */
import React, { useState, useEffect, useCallback } from "react";
import { BookOpen, Plus, Pencil, Trash2, CheckSquare, X } from "lucide-react";
import toast from "react-hot-toast";
import { apiService } from "../../../services/api";
import { ConfirmActionModal } from "./ConfirmActionModal";

const EMPTY_PROJECT = {
  title: "",
  description: "",
  status: "planning",
  startDate: "",
  endDate: ""
};

const EMPTY_TASK = {
  title: "",
  description: "",
  status: "todo",
  priority: "medium",
  dueDate: ""
};

export function ManageProjectsSection({ club }) {
  const clubId = club?._id || club?.id;
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(false);

  const [showProjectForm, setShowProjectForm] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [projectForm, setProjectForm] = useState(EMPTY_PROJECT);
  const [savingProject, setSavingProject] = useState(false);

  const [showTaskForm, setShowTaskForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskForm, setTaskForm] = useState(EMPTY_TASK);
  const [savingTask, setSavingTask] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState(null); // { type: 'project' | 'task', item }
  const [deleting, setDeleting] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const list = await apiService.getClubProjects(clubId);
      setProjects(Array.isArray(list) ? list : list?.projects || []);
    } catch (err) {
      toast.error(err.message || "Failed to load club projects");
    } finally {
      setLoading(false);
    }
  }, [clubId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const loadTasks = async (project) => {
    setSelectedProject(project);
    setShowTaskForm(false);
    setTasksLoading(true);
    try {
      const list = await apiService.getProjectTasks(clubId, project._id);
      setTasks(Array.isArray(list) ? list : list?.tasks || []);
    } catch (err) {
      toast.error(err.message || "Failed to load project tasks");
      setTasks([]);
    } finally {
      setTasksLoading(false);
    }
  };

  const openProjectForm = (project = null) => {
    if (project) {
      setEditingProject(project);
      setProjectForm({
        title: project.title || "",
        description: project.description || "",
        status: project.status || "planning",
        startDate: project.startDate ? String(project.startDate).slice(0, 10) : "",
        endDate: project.endDate ? String(project.endDate).slice(0, 10) : ""
      });
    } else {
      setEditingProject(null);
      setProjectForm(EMPTY_PROJECT);
    }
    setShowProjectForm(true);
  };

  const handleSaveProject = async (e) => {
    e.preventDefault();
    setSavingProject(true);
    try {
      const payload = {
        ...projectForm,
        startDate: projectForm.startDate || undefined,
        endDate: projectForm.endDate || undefined
      };
      if (editingProject) {
        await apiService.updateClubProject(clubId, editingProject._id, payload);
        toast.success("Project updated");
      } else {
        await apiService.createClubProject(clubId, payload);
        toast.success("Project created");
      }
      setShowProjectForm(false);
      setEditingProject(null);
      await loadProjects();
    } catch (err) {
      toast.error(err.message || "Failed to save project");
    } finally {
      setSavingProject(false);
    }
  };

  const openTaskForm = (task = null) => {
    if (task) {
      setEditingTask(task);
      setTaskForm({
        title: task.title || "",
        description: task.description || "",
        status: task.status || "todo",
        priority: task.priority || "medium",
        dueDate: task.dueDate ? String(task.dueDate).slice(0, 10) : ""
      });
    } else {
      setEditingTask(null);
      setTaskForm(EMPTY_TASK);
    }
    setShowTaskForm(true);
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!selectedProject) return;
    setSavingTask(true);
    try {
      const payload = {
        ...taskForm,
        dueDate: taskForm.dueDate || undefined
      };
      if (editingTask) {
        await apiService.updateProjectTask(
          clubId,
          selectedProject._id,
          editingTask._id,
          payload
        );
        toast.success("Task updated");
      } else {
        await apiService.createProjectTask(clubId, selectedProject._id, payload);
        toast.success("Task added");
      }
      setShowTaskForm(false);
      setEditingTask(null);
      await loadTasks(selectedProject);
    } catch (err) {
      toast.error(err.message || "Failed to save task");
    } finally {
      setSavingTask(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirm) return;
    setDeleting(true);
    try {
      if (deleteConfirm.type === "project") {
        await apiService.deleteClubProject(clubId, deleteConfirm.item._id);
        toast.success("Project deleted");
        if (selectedProject?._id === deleteConfirm.item._id) {
          setSelectedProject(null);
          setTasks([]);
        }
        await loadProjects();
      } else if (deleteConfirm.type === "task" && selectedProject) {
        await apiService.deleteProjectTask(
          clubId,
          selectedProject._id,
          deleteConfirm.item._id
        );
        toast.success("Task deleted");
        await loadTasks(selectedProject);
      }
      setDeleteConfirm(null);
    } catch (err) {
      toast.error(err.message || "Failed to delete item");
    } finally {
      setDeleting(false);
    }
  };

  const statusTone = (status) => {
    if (status === "active") return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (status === "completed") return "bg-sky-50 text-sky-700 border-sky-200";
    if (status === "cancelled") return "bg-rose-50 text-rose-700 border-rose-200";
    return "bg-amber-50 text-amber-800 border-amber-200";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Projects</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Plan club initiatives, track milestones, and assign operational tasks.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openProjectForm()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Project</span>
        </button>
      </div>

      {showProjectForm && (
        <form
          onSubmit={handleSaveProject}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">
              {editingProject ? "Edit Project" : "New Project"}
            </h3>
            <button
              type="button"
              onClick={() => setShowProjectForm(false)}
              className="p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Title *
              </label>
              <input
                type="text"
                required
                value={projectForm.title}
                onChange={(e) => setProjectForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Campus Tech Mentorship Program"
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Description *
              </label>
              <textarea
                rows={3}
                required
                value={projectForm.description}
                onChange={(e) =>
                  setProjectForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="Goals, deliverables, and student impact..."
                className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Status
                </label>
                <select
                  value={projectForm.status}
                  onChange={(e) =>
                    setProjectForm((p) => ({ ...p, status: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="planning">Planning</option>
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Start Date
                </label>
                <input
                  type="date"
                  value={projectForm.startDate}
                  onChange={(e) =>
                    setProjectForm((p) => ({ ...p, startDate: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  End Date
                </label>
                <input
                  type="date"
                  value={projectForm.endDate}
                  onChange={(e) =>
                    setProjectForm((p) => ({ ...p, endDate: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowProjectForm(false)}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProject}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {savingProject ? "Saving..." : editingProject ? "Save Changes" : "Create Project"}
            </button>
          </div>
        </form>
      )}

      {selectedProject && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <span
                className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${statusTone(
                  selectedProject.status
                )}`}
              >
                {selectedProject.status}
              </span>
              <h3 className="text-base font-bold text-slate-900 mt-1.5">
                {selectedProject.title}
              </h3>
              <p className="text-sm text-slate-600 mt-1">{selectedProject.description}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedProject(null)}
              className="p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-sky-600" />
              <span>Project Tasks ({tasks.length})</span>
            </h4>
            <button
              type="button"
              onClick={() => openTaskForm()}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800"
            >
              Add Task
            </button>
          </div>

          {showTaskForm && (
            <form
              onSubmit={handleSaveTask}
              className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3"
            >
              <input
                type="text"
                required
                value={taskForm.title}
                onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Task title *"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              />
              <textarea
                rows={2}
                value={taskForm.description}
                onChange={(e) =>
                  setTaskForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="Task notes (optional)"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={taskForm.status}
                  onChange={(e) => setTaskForm((p) => ({ ...p, status: e.target.value }))}
                  className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <select
                  value={taskForm.priority}
                  onChange={(e) => setTaskForm((p) => ({ ...p, priority: e.target.value }))}
                  className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                >
                  <option value="low">Low Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="high">High Priority</option>
                </select>
                <input
                  type="date"
                  value={taskForm.dueDate}
                  onChange={(e) => setTaskForm((p) => ({ ...p, dueDate: e.target.value }))}
                  className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTaskForm(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTask}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 text-white hover:bg-sky-700"
                >
                  {savingTask ? "Saving..." : editingTask ? "Save Task" : "Add Task"}
                </button>
              </div>
            </form>
          )}

          {tasksLoading ? (
            <p className="text-xs text-slate-500">Loading tasks...</p>
          ) : tasks.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">
              No tasks recorded for this project yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {tasks.map((task) => (
                <div
                  key={task._id}
                  className="px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{task.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 capitalize">
                      {task.status?.replace("_", " ")} · {task.priority || "medium"} priority
                      {task.dueDate
                        ? ` · Due ${new Date(task.dueDate).toLocaleDateString()}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openTaskForm(task)}
                      className="text-xs font-semibold text-sky-700 hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirm({ type: "task", item: task })}
                      className="text-xs font-semibold text-rose-700 hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((s) => (
            <div
              key={s}
              className="bg-white border border-slate-200 rounded-xl p-5 animate-pulse h-24"
            />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <BookOpen className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-900">No projects yet</p>
          <p className="text-xs text-slate-500">
            Create your first project to organize workshops, competitions, or community initiatives.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((proj) => (
            <div
              key={proj._id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span
                    className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${statusTone(
                      proj.status
                    )}`}
                  >
                    {proj.status}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">{proj.title}</h3>
                <p className="text-sm text-slate-600 mt-1 line-clamp-2">{proj.description}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => loadTasks(proj)}
                  className="text-xs font-semibold text-sky-700 hover:text-sky-800"
                >
                  Open Tasks &amp; Details
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openProjectForm(proj)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteConfirm({ type: "project", item: proj })}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-rose-200 text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(deleteConfirm)}
        title={
          deleteConfirm?.type === "project" ? "Delete Project?" : "Delete Task?"
        }
        message={`Are you sure you want to delete "${deleteConfirm?.item?.title}"? This action cannot be undone.`}
        confirmLabel="Delete"
        tone="danger"
        loading={deleting}
        onCancel={() => setDeleteConfirm(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
