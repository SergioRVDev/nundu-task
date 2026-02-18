import { useEffect, useState } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { apiGet, apiPut, apiDelete } from "@/lib/apiMethods";
import { Edit, Trash2 } from "lucide-react";
import EditTaskModal from "./EditTaskModal";
import ConfirmationModal from "./ConfirmationModal";

interface Developer {
    id: string;
    name: string;
    email: string;
    role?: string;
}

interface Sprint {
    id: string;
    name: string;
    status?: string;
}

interface Task {
    id: string;
    title: string;
    sprint: string;
    priority: string;
    developer?: string;
    assignedTo?: string;
    endDate?: string;
    state: string;
    description?: string;
    startDate?: string;
}

interface KanbanSectionProps {
    tasks: Task[];
    refreshTasks: () => Promise<void>;
}

export default function KanbanSection({ tasks, refreshTasks }: KanbanSectionProps) {
    const [localTasks, setLocalTasks] = useState<Task[]>(tasks);
    const [developers, setDevelopers] = useState<Developer[]>([]);
    const [sprints, setSprints] = useState<Sprint[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingTask, setEditingTask] = useState<Task | null>(null);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [taskToDelete, setTaskToDelete] = useState<string | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    useEffect(() => {
        setLocalTasks(tasks);
    }, [tasks]);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        // TASKS are passed as props now
        const devsResponse = await apiGet<Developer[]>("/developers");
        const sprintsResponse = await apiGet<Sprint[]>("/sprints");

        if (devsResponse.success && devsResponse.data) {
            setDevelopers(devsResponse.data);
        }
        if (sprintsResponse.success && sprintsResponse.data) {
            setSprints(sprintsResponse.data);
        }

        setLoading(false);
    };

    const TASK_STATES = [
        { id: "to-do", name: "To Do", color: "bg-gray-100" },
        { id: "in-progress", name: "In Progress", color: "bg-gray-100" },
        { id: "to-validate", name: "To Validate", color: "bg-gray-100" },
        { id: "done", name: "Done", color: "bg-gray-100" },
    ];

    const onDragEnd = async (result: any) => {
        if (!result.destination) return;

        const { source, destination, draggableId } = result;

        if (source.droppableId === destination.droppableId) return;

        // Optimistic update
        const taskIndex = localTasks.findIndex((t: Task) => t.id === draggableId);
        if (taskIndex === -1) return;

        const updatedTask = { ...localTasks[taskIndex], state: destination.droppableId };
        
        const newLocalTasks = [...localTasks];
        newLocalTasks[taskIndex] = updatedTask;
        
        setLocalTasks(newLocalTasks);
        
        const response = await apiPut(`/tasks/${draggableId}`, updatedTask);
        
        if (!response.success) {
            console.error("Error updating task state:", response.error);
            // Revert on failure
            setLocalTasks(localTasks);
            refreshTasks(); // Sync with server just in case
        } else {
            // Optional: refreshTasks if you want to ensure total sync, 
            // but for smooth UX we might want to rely on the successful optimistic update 
            // OR confirm strictly. Usually with optimistic UI we trust our local change.
            // But getting a fresh sort order might be good eventually. 
            // For now, let's just leave it optimistically updated.
             refreshTasks();
        }
    };

    const handleDeleteClick = (taskId: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setTaskToDelete(taskId);
        setShowDeleteModal(true);
    };

    const confirmDeleteTask = async () => {
        if (!taskToDelete) return;

        setDeleteLoading(true);
        const response = await apiDelete(`/tasks/${taskToDelete}`);
        
        if (response.success) {
            // Remove from local state immediately for better UX
            setLocalTasks(localTasks.filter((t: any) => t.id !== taskToDelete));
            refreshTasks();
            setShowDeleteModal(false);
            setTaskToDelete(null);
        } else {
            console.error("Error deleting task:", response.error);
            // Optionally show an error toast here
        }
        setDeleteLoading(false);
    };

    if (loading) {
        return (
            <main className="h-full w-full flex items-center justify-center">
                <p className="text-gray-500">Loading...</p>
            </main>
        );
    }

    return (
        <main className="h-full w-full flex flex-col gap-8">
            <DragDropContext onDragEnd={onDragEnd}>
                <section className="grid grid-cols-4 gap-3 items-start justify-between bg-white shadow-sm p-3 rounded-lg h-full overflow-hidden">
                    {TASK_STATES.map((state) => {
                        const columnTasks = localTasks.filter((t: any) => t.state === state.id);
                        return (
                            <div key={state.id} className="w-full h-full bg-[#FAFAFA] rounded-lg p-4 flex flex-col gap-4 overflow-hidden">
                                <div className="flex items-center justify-between">
                                    <h1 className="text-base font-bold text-gray-600 w-full text-left">{state.name}</h1>
                                    <span className="text-sm font-bold text-gray-600 bg-gray-200 px-2 py-0.5 rounded-full">{columnTasks.length}</span>
                                </div>
                                <Droppable droppableId={state.id}>
                                    {(provided) => (
                                        <div
                                            {...provided.droppableProps}
                                            ref={provided.innerRef}
                                            className="flex flex-col gap-3 overflow-y-auto max-h-full h-full pb-2"
                                        >
                                            {columnTasks.map((task: any, index: number) => (
                                                <Draggable key={task.id} draggableId={task.id} index={index}>
                                                    {(provided) => (
                                                        <div
                                                            ref={provided.innerRef}
                                                            {...provided.draggableProps}
                                                            {...provided.dragHandleProps}
                                                            style={{ ...provided.draggableProps.style }}
                                                            className="bg-white rounded-lg p-4 flex flex-col gap-2 shadow-sm border border-gray-100 hover:shadow-md hover:border-blue-500 transition-all duration-200 group"
                                                        >
                                                            <div className="flex items-center justify-between">
                                                                <div className="flex items-center justify-start gap-2">
                                                                    <p className="bg-[#DBEAFF] w-fit text-xs font-medium text-[#2E8BFF] px-2 py-1 rounded-md">{task.sprint}</p>
                                                                    <p className={`w-fit text-xs font-medium px-2 py-1 rounded-md ${task.priority === 'High' ? 'bg-[#FFD1DC] text-[#FF0000]' : 'bg-gray-100 text-gray-600'}`}>{task.priority}</p>
                                                                </div>
                                                                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            setEditingTask(task);
                                                                        }}
                                                                        className="cursor-pointer p-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                                        title="Edit task"
                                                                    >
                                                                        <Edit size={16} />
                                                                    </button>
                                                                    <button
                                                                        onClick={(e) => handleDeleteClick(task.id, e)}
                                                                        className="cursor-pointer p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                                                                        title="Delete task"
                                                                    >
                                                                        <Trash2 size={16} />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                            <h2 className="text-sm font-bold text-gray-700 line-clamp-2">{task.title}</h2>
                                                            <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-50">
                                                                <div className="flex flex-col">
                                                                    <span className="text-[10px] text-gray-400">Developer</span>
                                                                    <span className="text-xs font-medium text-gray-600">
                                                                        {task.assignedTo 
                                                                            ? developers.find(d => d.id === task.assignedTo)?.name || "Unknown"
                                                                            : "Unassigned"}
                                                                    </span>
                                                                </div>
                                                                {task.endDate && task.endDate !== "-" && task.endDate !== null && (
                                                                    <div className="flex flex-col items-end">
                                                                        <span className="text-[10px] text-gray-400">End Date</span>
                                                                        <span className="text-xs font-medium text-gray-600">{task.endDate}</span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}
                                                </Draggable>
                                            ))}
                                            {provided.placeholder}
                                        </div>
                                    )}
                                </Droppable>
                            </div>
                        );
                    })}
                </section>
            </DragDropContext>

            {editingTask && (
                <EditTaskModal
                    task={editingTask}
                    onClose={() => setEditingTask(null)}
                    onSuccess={() => fetchData()}
                    developers={developers}
                    sprints={sprints}
                />
            )}

            <ConfirmationModal
                isOpen={showDeleteModal}
                onClose={() => {
                    setShowDeleteModal(false);
                    setTaskToDelete(null);
                }}
                onConfirm={confirmDeleteTask}
                title="Delete Task"
                message="Are you sure you want to delete this task? This action cannot be undone."
                confirmText="Delete"
                cancelText="Cancel"
                variant="danger"
                isLoading={deleteLoading}
            />
        </main>
    );
}
