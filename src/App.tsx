import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { keepPreviousData, QueryClient, QueryClientProvider, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
const BASE_URL = 'http://localhost:8000';
export interface Task {
  id: string;
  title: string;
  completed: boolean;
  createdAt: Date;
}
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      gcTime: 60 * 1000 * 5,
      retry: 3,
      refetchOnWindowFocus: false,
    },
  },
});

function TaskManager() {
  const queryClient = useQueryClient();
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const { data: tasks, isLoading, isFetching, error, refetch, isError } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => fetch(`${BASE_URL}/getTasks`).then(res => res.json()),
    placeholderData: keepPreviousData
  });
  // 2. 按ID查询 - 获取单个任务
  const { data: selectedTask } = useQuery({
    queryKey: ['task', selectedTaskId],
    queryFn: () => fetch(`${BASE_URL}/getTaskById/${selectedTaskId}`).then(res => res.json()),
    enabled: !!selectedTaskId
  });
  //并发查询
  const firstTwoTasksQueries = useQueries({
    queries: tasks?.slice(0, 2).map((task: { id: any; }) => ({
      queryKey: ['task', task.id],
      queryFn: () => fetch(`${BASE_URL}/getTaskById/${task.id}`).then(res => res.json()),
    })) || []
  })
  const createTask = useMutation({
    mutationFn: (task: Task) => fetch(`${BASE_URL}/createTask`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(task),
    }).then(res => res.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setNewTaskTitle('');
    },
    onError: (error) => {
      alert(`创建失败: ${error.message}`);
    }
  })
  //更新任务
  const updateTask = useMutation({
    mutationFn: ({ id, completed, title }: { id: string, completed: boolean, title?: string }) => fetch(`${BASE_URL}/updateTask/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ id, completed, title }),
    }).then(res => res.json()),
    onMutate: async ({ id, completed, title }) => {
      await queryClient.cancelQueries({ queryKey: ['tasks'] });
      const previousTasks = queryClient.getQueryData<Task[]>(['tasks']);
      queryClient.setQueryData(['tasks'], (old: Task[] | undefined) =>
        old?.map((task) => task.id === id ? { ...task, completed, title: title ?? task.title } : task)
      );
      return { previousTasks };
    },
    onError: (err, variables, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(['tasks'], context.previousTasks);
      }
      alert(`更新失败: ${err.message}`);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    }
  })
  //删除任务
  const deleteTask = useMutation({
    mutationFn: (id: string) => fetch(`${BASE_URL}/deleteTask/${id}`, {
      method: 'DELETE',
    }).then(res => res.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (error) => {
      alert(`删除失败: ${error.message}`);
    }
  })
  const handleCreateTask = () => {
    if (newTaskTitle.trim()) {
      createTask.mutate({
        id: Date.now().toString(),
        title: newTaskTitle,
        completed: false,
        createdAt: new Date(),
      });
    }
  }
  const handleToggleTask = (task: Task) => {
    updateTask.mutate({
      id: task.id,
      completed: !task.completed,
    });
  }
  const handleDeleteTask = (id: string) => {
    if (window.confirm('确定删除吗？')) {
      deleteTask.mutate(id);
    }
  }
  const handleTaskHover = (id: string) => {
    queryClient.prefetchQuery({
      queryKey: ['task', id],
      queryFn: () => fetch(`${BASE_URL}/getTaskById/${id}`).then(res => res.json()),
    })
  }
  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      <h1>TaskManager</h1>
      <div style={{ marginBottom: '20px' }}>
        <input
          type="text"
          value={newTaskTitle}
          onChange={(e) => setNewTaskTitle(e.target.value)}
          placeholder="请输入任务"
          style={{ marginRight: '10px', padding: '8px', width: '200px', border: '1px solid #ccc' }}
          onKeyPress={(e) => e.key === 'Enter' && handleCreateTask()}
        />
        <button
          onClick={handleCreateTask}
          disabled={createTask.isPending}
          style={{ marginLeft: '10px', padding: '8px 16px' }}
        >{createTask.isPending ? '创建中...' : '创建任务'}</button>
      </div>
      <div style={{ marginBottom: '20px', color: '#666' }}>
        {isLoading ? '加载中...' : '手动刷新'}
        {isFetching && '后台加载中...'}
        {isError && `错误：${error.message}`}
        <button onClick={() => refetch()} style={{ marginLeft: '10px', padding: '4px 8px' }}>手动刷新</button>
      </div>
      <div style={{ border: '1px solid #ddd', borderRadius: '4px', padding: '10px' }}>
        <h3>任务列表({tasks?.length || 0})</h3>
        {
          tasks?.map((task: Task) => (
            <div key={task.id} style={{ padding: '8px', borderBottom: '1px solid #eee' }}>
              <input
                type="checkbox"
                checked={task.completed}
                onChange={() => handleToggleTask(task)}
                style={{ marginRight: '10px' }}
              />
              <span style={{ textDecoration: task.completed ? 'line-through' : 'none' }}>{task.title}</span>
              <button onClick={(e) => {
                e.stopPropagation();
                handleDeleteTask(task.id)
              }}
                style={{
                  background: 'none',
                  border: '1px solid #ff4444',
                  color: '#ff4444',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  marginLeft: '10px',
                  cursor: 'pointer',
                }}>Delete</button>
            </div>
          ))
        }
      </div>
      {
        selectedTask && (
          <div style={{ border: '1px solid #ddd', borderRadius: '4px', marginTop: '20px' }}>
            <h1>任务详情</h1>
            <div style={{ padding: '8px' }}>
              <p><strong>任务ID:</strong> {selectedTask.id}</p>
              <p><strong>任务标题:</strong> {selectedTask.title}</p>
              <p><strong>任务状态:</strong> {selectedTask.completed ? '已完成' : '未完成'}</p>
              <p><strong>创建时间:</strong> {selectedTask.createdAt.toLocaleString()}</p>
            </div>
          </div>
        )
      }
      <div style={{ marginTop: '20px', fontSize: '14px', color: '#666' }}>
        <h4>统计信息</h4>
        <p>✅ 已完成: {tasks?.filter((t: { completed: any; }) => t.completed).length || 0}</p>
        <p>🔄 进行中: {tasks?.filter((t: { completed: any; }) => !t.completed).length || 0}</p>
        <p>🔥 缓存状态:
          {isLoading ? ' 加载中' : ''}
          {isFetching ? ' 后台获取中' : ''}
          {!isLoading && !isFetching ? ' 已缓存' : ''}
        </p>
      </div>
    </div>
  )
}
function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TaskManager />
      <ReactQueryDevtools />
    </QueryClientProvider>
  )
}
export default App;