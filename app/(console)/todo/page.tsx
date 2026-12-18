import { getMe } from "@/lib/data";
import { TodoApp } from "@/components/todo/TodoApp";
import { loadTodo } from "./actions";
import type { Person } from "@/lib/todo";

export const metadata = { title: "To Do" };

export default async function TodoPage() {
  const { supabase, user } = await getMe();
  const [{ todos, lists }, { data: people }] = await Promise.all([
    loadTodo(),
    supabase.from("profiles").select("id, full_name, role").eq("is_active", true).not("role", "in", "(orang_tua)").order("full_name"),
  ]);
  return <TodoApp me={user.id} initialTodos={todos} initialLists={lists} people={(people ?? []) as Person[]} />;
}
