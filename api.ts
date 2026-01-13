import express from "express";
import cors from "cors";
import logger from "morgan";
const app = express();
app.use(cors({
    allowedHeaders: ["Content-Type", "Authorization"],
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
}));
app.use(logger("dev"));
app.use(express.json()); // 解析 JSON 请求体
export interface Task {
    id: string;
    title: string;
    completed: boolean;
    createdAt: Date;
}
// 模拟 API 延迟
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
// 模拟数据库
let tasks: Task[] = [
    { id: '1', title: '学习 React', completed: false, createdAt: new Date() },
    { id: '2', title: '掌握 TanStack Query', completed: false, createdAt: new Date() },
];
const users = new Array(10).fill(0).map((_, i) => ({ id: i + 1, name: `User-name ${i + 1}` }));
app.get("/getTasks", async (_req: any, res: any) => {
    await delay(800);
    res.json(tasks);
});
// 2. 按ID查询 - 获取单个任务
app.get("/getTaskById/:id", async (req: any, res: any) => {
    await delay(500);
    const task = tasks.find(task => task.id === req.params.id);
    res.json(task || null);
});
// 3. 创建任务 - Mutation
app.post("/createTask", async (req: any, res: any) => {
    await delay(800);
    console.log(req.body, 222);

    const newTask: Task = {
        id: Date.now().toString(),
        title: req.body.title,
        completed: false,
        createdAt: new Date(),
    };
    tasks.push(newTask);
    res.json(newTask);
})
// 4. 更新任务 - Mutation
app.put("/updateTask/:id", async (req: any, res: any) => {
    await delay(800);
    const task = tasks.find(task => task.id === req.params.id);
    if (!task) {
        res.status(404).json({ error: "Task not found" });
        return;
    }
    if (req.body.title !== undefined) {
        task.title = req.body.title;
    }
    if (req.body.completed !== undefined) {
        task.completed = req.body.completed;
    }
    res.json(task);
})
// 5. 删除任务 - Mutation
app.delete("/deleteTask/:id", async (req: any, res: any) => {
    await delay(800);
    tasks = tasks.filter(task => task.id !== req.params.id);
    res.json({ message: "Task deleted" });
})
app.get("/users", (_req: any, res: any) => {
    res.json(users);
});
app.listen(8000, () => console.log("Server started on port 8000"));
