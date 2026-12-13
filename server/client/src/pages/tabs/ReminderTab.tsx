import { priorityLabels } from "../../../../shared/priority.ts";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  type CollisionDetection,
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  MouseSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { SortableContext, useSortable } from "@dnd-kit/sortable";
import { moveTask, type TaskPosition } from "../../utils/taskOrder.ts";
import { parseTaskDate } from "../../utils/taskAgenda.ts";
import { Alert, Success } from "../../components/index.ts";
import {
  createPost,
  deletePost,
  getPosts,
  ReminderPostPayload,
  reorderPosts,
  updatePost,
} from "../../controllers/ReminderPostsController.ts";
import ReminderDialog from "../../components/ReminderDialog.tsx";
import { useTaskPager } from "../../hooks/useTaskPager.ts";
import { useApp } from "../../contexts/AppContext.tsx";
import { useAuth, useErrorHandler } from "../../hooks/index.ts";
import { ReminderPost, TaskAccount } from "../../types/index.ts";
import { canUserWrite, isUserAdmin } from "../../utils/permissions.ts";

const STATUS_OPTIONS: Array<{ value: ReminderPost["status"]; label: string }> = [
  { value: "todo", label: "À faire" },
  { value: "doing", label: "En cours" },
  { value: "done", label: "Terminé" },
];

const COLUMN_ID_PREFIX = "reminder-column-";

const normalizeDueDate = (dueDate?: string | Date | null): string => {
  if (!dueDate) {
    return "";
  }

  const parsedDate = dueDate instanceof Date ? dueDate : new Date(dueDate);

  if (Number.isNaN(parsedDate.getTime())) {
    return "";
  }

  return parsedDate.toISOString().slice(0, 10);
};

const toPayload = (post: ReminderPost): ReminderPostPayload => ({
  priorityColor: post.priorityColor,
  title: post.title,
  body: post.body || "",
  status: post.status || "todo",
  dueDate: normalizeDueDate(post.dueDate),
  dueTime: post.dueTime || "",
  amount: post.amount ?? null,
  sortOrder: post.sortOrder,
  recurrence: post.recurrence || "none",
  expectedUpdatedAt: post.updatedAt,
});

const compareByManualOrder = (a: ReminderPost, b: ReminderPost): number => {
  return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
};

const getColumnId = (status: ReminderPost["status"]): string => `${COLUMN_ID_PREFIX}${status}`;

const isColumnId = (id: string): boolean => id.startsWith(COLUMN_ID_PREFIX);

const getStatusFromColumnId = (columnId: string): ReminderPost["status"] =>
  columnId.replace(COLUMN_ID_PREFIX, "") as ReminderPost["status"];

const shortDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

function TaskLabel({ post }: { post: ReminderPost }) {
  const date = parseTaskDate(post.dueDate);
  return (
    <span className="reminder-task-title">
      <strong><i className="fa-solid fa-flag task-priority" data-level={post.priorityColor}
        aria-label={priorityLabels[post.priorityColor]} title={priorityLabels[post.priorityColor]} /> {post.title}</strong>
      {(post.assigneeName || date) && <small>
        {post.assigneeName && <span><i className="fa-solid fa-user" aria-hidden /> {post.assigneeName}</span>}
        {date && <time dateTime={normalizeDueDate(post.dueDate)}><i className="fa-regular fa-calendar" aria-hidden /> {shortDate.format(date)}</time>}
      </small>}
    </span>
  );
}

function SortableReminderCard({ post, draggable, shift, onOpen }: {
  post: ReminderPost; draggable: boolean; shift: number; onOpen: (post: ReminderPost) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useSortable({
    id: post._id, disabled: { draggable: !draggable, droppable: false }, data: { status: post.status },
  });
  return (
    <button type="button" ref={setNodeRef} {...(draggable ? attributes : {})} {...listeners}
      className={`reminder-task-card status-${post.status} ${isDragging ? "is-dragging" : ""}`}
      data-shift={shift} data-movable={draggable} onClick={() => onOpen(post)} title={post.title}>
      <TaskLabel post={post} />
    </button>
  );
}

const ReminderColumn = ({
  status,
  label,
  offset,
  posts,
  canMove,
  preview,
  onOpen,
  onAdd,
}: {
  status: ReminderPost["status"];
  label: string;
  offset: number;
  posts: ReminderPost[];
  canMove: (post: ReminderPost) => boolean;
  preview: Map<string, number>;
  onOpen: (post: ReminderPost) => void;
  onAdd?: () => void;
}) => {
  const { setNodeRef, isOver } = useDroppable({
    id: getColumnId(status),
    data: {
      type: "column",
      status,
    },
  });

  return (
    <section
      data-current={offset === 0}
      style={{ "--page-offset": offset } as CSSProperties}
      className={`reminder-column column-${status} ${isOver ? "is-over" : ""}`}>
      <div className="reminder-column-head">
        <h2>{label}</h2>
        <span className="reminder-column-count">{posts.length}</span>
      </div>

      <div ref={setNodeRef} className={`reminder-column-list ${isOver ? "is-over" : ""}`}>
        <SortableContext items={posts.map((post) => post._id)} strategy={() => null}>
          {posts.map((post) => (
            <SortableReminderCard key={post._id} post={post} draggable={canMove(post)} shift={preview.get(post._id) ?? 0} onOpen={onOpen} />
          ))}
        </SortableContext>
        {!onAdd && !posts.length && <p className="muted-copy">Aucune tâche</p>}
      </div>
      {onAdd && (
        <button type="button" className="reminder-add" onClick={onAdd} aria-label={`Ajouter une tâche dans « ${label} »`}>
          <i aria-hidden="true" className="fa-solid fa-plus" /> Ajouter une tâche
        </button>
      )}
    </section>
  );
};

const ReminderTab = () => {
  const { reminderPosts, setReminderPosts } = useApp();
  const { user } = useAuth();
  const { error, success, setError, setSuccess, handleAsyncOperation } = useErrorHandler();
  const canWrite = canUserWrite(user);

  const [selection, setSelection] = useState<{ status: ReminderPost["status"]; post?: ReminderPost } | null>(null);
  const [accounts, setAccounts] = useState<TaskAccount[]>([]);
  const [mine, setMine] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [overId, setOverId] = useState<string | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const pager = useTaskPager(STATUS_OPTIONS.length);
  const currentStatus = STATUS_OPTIONS[pager.index].value;
  const latestLoadRequestRef = useRef(0);
  const reminderVersionRef = useRef(0);

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 6,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 260,
        tolerance: 8,
      },
    })
  );

  const loadReminderPosts = async (expectedVersion: number = reminderVersionRef.current) => {
    const requestId = ++latestLoadRequestRef.current;
    const data = await getPosts();

    if (requestId !== latestLoadRequestRef.current || expectedVersion !== reminderVersionRef.current) {
      return;
    }

    const orderedPosts = [...data.posts].sort(compareByManualOrder);
    setAccounts(data.accounts);
    setReminderPosts(orderedPosts);
  };

  useEffect(() => {
    loadReminderPosts().catch((loadError) => {
      setError(loadError instanceof Error ? loadError.message : "Erreur lors du chargement des tâches");
    });
  }, []);

  const canManagePost = (post: ReminderPost): boolean => {
    return canWrite && (post.user === user.id || isUserAdmin(user));
  };

  const finishChange = (message?: string) => {
    setSelection(null);
    if (message) setSuccess(message);
    void handleAsyncOperation(() => loadReminderPosts()).catch(() => undefined);
  };

  const canMove = (post: ReminderPost) => !savingOrder && canWrite && (canManagePost(post) || post.assignee === user.id);
  const orderedPosts = [...reminderPosts].sort(compareByManualOrder);
  const visible = mine ? orderedPosts.filter(post => post.assignee === user.id) : orderedPosts;
  const activeDragPost = visible.find(post => post._id === activeDragId);

  function position(id: string | null): TaskPosition | null {
    if (!id) return null;
    if (isColumnId(id)) return { status: getStatusFromColumnId(id), before: null };
    const next = visible.find(post => post._id === id);
    return next ? { status: next.status, before: id } : null;
  }

  // Hit-test untransformed card slots. A gap means "before the next card", not "append".
  const collisions: CollisionDetection = ({ pointerCoordinates: point, droppableRects }) => {
    const board = pager.boardRef.current?.getBoundingClientRect();
    if (!board || !point || point.y < board.top || point.y > board.bottom) return [];
    const column = pager.mobile ? currentStatus : STATUS_OPTIONS.find(({ value }) => {
      const rect = droppableRects.get(getColumnId(value));
      return rect && point.x >= rect.left - 10 && point.x <= rect.right + 10;
    })?.value;
    if (!column) return [];
    const next = visible.find(post => {
      if (post.status !== column || post._id === activeDragId) return false;
      const rect = droppableRects.get(post._id);
      return rect && point.y < rect.top + rect.height / 2;
    });
    return [{ id: next?._id ?? getColumnId(column) }];
  };

  const preview = new Map<string, number>();
  const target = position(overId);
  if (activeDragPost && target) {
    const moved = moveTask(visible, activeDragPost._id, target);
    for (const { value } of STATUS_OPTIONS) {
      const indices = new Map(moved.filter(task => task.status === value).map((task, i) => [task._id, i]));
      visible.filter(task => task.status === value).forEach((task, i) => {
        preview.set(task._id, (indices.get(task._id) ?? i) - i);
      });
    }
  }

  const handleDragStart = (event: DragStartEvent) => {
    const activeId = String(event.active.id);
    const activePost = orderedPosts.find((post) => post._id === activeId);

    if (!activePost || !canMove(activePost)) {
      setActiveDragId(null);
      return;
    }

    pager.startDrag(event);
    setActiveDragId(activeId);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    pager.stopDrag();
    setActiveDragId(null);
    setOverId(null);
    const destination = position(event.over ? String(event.over.id) : null);
    if (!destination || !activeDragPost || !canMove(activeDragPost)) return;
    const activeId = activeDragPost._id;
    if (moveTask(visible, activeId, destination) === visible) return;
    const nextPosts = moveTask(orderedPosts, activeId, destination);
    setSavingOrder(true);
    const previousPosts = orderedPosts;
    const nextReminderVersion = reminderVersionRef.current + 1;
    reminderVersionRef.current = nextReminderVersion;
    setReminderPosts(nextPosts);

    await handleAsyncOperation(async () => {
      await reorderPosts(nextPosts.map(post => post._id), {
        id: activeId, status: destination.status, expectedUpdatedAt: activeDragPost.updatedAt,
      });
      await loadReminderPosts(nextReminderVersion);
    }, null).catch(async () => {
      setReminderPosts(previousPosts);
      await loadReminderPosts(nextReminderVersion).catch(() => undefined);
    }).finally(() => setSavingOrder(false));
  };

  return (
    <section className="card reminder-card-shell">
      {success && <Success msg={success} setMsg={setSuccess} />}
      {error && <Alert msg={error} setMsg={setError} />}

      <header className="board-heading">
        <h1 className="title reminder-title">Tâches</h1>
        <button className="ghost-button mine-filter" aria-pressed={mine} onClick={() => setMine(!mine)}>
          <i className="fa-solid fa-user" aria-hidden /> Assignées à moi
        </button>
      </header>
      {selection && (
        <ReminderDialog
          accounts={accounts}
          initialAssignee={mine ? user.id ?? undefined : undefined}
          post={selection.post}
          column={STATUS_OPTIONS.find(({ value }) => value === selection.status)?.label}
          canManage={selection.post ? canManagePost(selection.post) : canWrite}
          onClose={() => setSelection(null)}
          onSave={async (fields) => {
            const response = selection.post
              ? await updatePost(selection.post._id, { ...toPayload(selection.post), ...fields })
              : await createPost({ ...fields, status: selection.status });
            finishChange(response.success);
          }}
          onDelete={async (id) => finishChange((await deletePost(id)).success)}
        />
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={collisions}
        onDragOver={({ over }) => setOverId(over ? String(over.id) : null)}
        onDragStart={handleDragStart}
        onDragMove={pager.moveDrag}
        onDragCancel={() => {
          pager.stopDrag();
          setOverId(null);
          setActiveDragId(null);
        }}
        onDragEnd={handleDragEnd}
      >
        {pager.mobile ? (
          <p className="reminder-order-hint">
            Balayez pour changer de colonne.{canWrite && " Maintenez une tâche pour la déplacer."}
          </p>
        ) : canWrite && orderedPosts.length > 0 && (
          <p className="reminder-order-hint">Glissez une tâche pour la déplacer ou changer son ordre.</p>
        )}

        <div className="reminder-board-columns" data-dragging={!!activeDragId} ref={pager.boardRef} {...pager.swipe}>
          {STATUS_OPTIONS.map((column, index) => (
            <ReminderColumn
              key={column.value}
              offset={index - pager.index}
              status={column.value}
              label={column.label}
              posts={visible.filter(post => post.status === column.value)}
              preview={preview}
              canMove={canMove}
              onOpen={(post) => setSelection({ status: column.value, post })}
              onAdd={canWrite ? () => setSelection({ status: column.value }) : undefined}
            />
          ))}
        </div>

        {pager.mobile && (
          <nav className="reminder-pager" aria-label="Colonnes des tâches">
            {STATUS_OPTIONS.map(({ value, label }, index) => (
              <button
                key={value}
                type="button"
                aria-label={label}
                aria-current={value === currentStatus ? "step" : undefined}
                onClick={() => pager.select(index)}
              />
            ))}
            <span className="sr-only" aria-live="polite">{STATUS_OPTIONS[pager.index].label}</span>
          </nav>
        )}

        {typeof document !== "undefined"
          ? createPortal(
              <DragOverlay zIndex={999} dropAnimation={null}>
                {activeDragPost ? (
                  <article className={`reminder-task-card status-${activeDragPost.status} drag-overlay`}>
                    <TaskLabel post={activeDragPost} />
                  </article>
                ) : null}
              </DragOverlay>,
              document.body
            )
          : null}
      </DndContext>
    </section>
  );
};

export default ReminderTab;
