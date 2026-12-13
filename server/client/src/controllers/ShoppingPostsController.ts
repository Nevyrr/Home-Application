import type { Priority } from "../../../shared/priority.ts";
import { ShoppingDay } from "../types/index.ts";
import { fetchWithAuth } from "../utils/authClient.ts";
import { ApiEnvelope, getApiMessage, readApiResponse } from "../utils/api.ts";

interface ApiResponse extends ApiEnvelope<{ posts?: ShoppingDay[] }> {
  posts?: ShoppingDay[];
  success?: string;
  error?: string;
}

export interface AiShoppingItem {
  title: string;
  count: number;
  unit: string;
}

interface AiGenerateResponse extends ApiEnvelope<{ items?: AiShoppingItem[] }> {
  items?: AiShoppingItem[];
  success?: string;
}

/**************************** Get all shopping-posts  ********************************/
const getPosts = async (): Promise<{ posts: ShoppingDay[] }> => {
  const res = await fetchWithAuth("/api/shopping-posts");
  const data = await readApiResponse<ApiResponse>(res, "Impossible de charger les courses");

  return {
    posts: data.data?.posts || data.posts || [],
  };
};

/**************************** Create shopping-posts  ******************************/
const createPost = async (
  title: string,
  count: number,
  unit: string,
  priorityColor: Priority
): Promise<ApiResponse> => {
  if (!title || !count || priorityColor === undefined) {
    throw Error("Tous les champs sont obligatoires");
  }

  const res = await fetchWithAuth("/api/shopping-posts", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ title, count, unit, priorityColor }),
  });

  const data = await readApiResponse<ApiResponse>(res, "Impossible de creer l'article");
  return { ...data, success: getApiMessage(data) };
};

/**************************** Delete shopping-posts  ******************************/
const deletePost = async (_id: string): Promise<ApiResponse> => {
  const res = await fetchWithAuth(`/api/shopping-posts/${_id}`, {
    method: "DELETE",
  });

  const data = await readApiResponse<ApiResponse>(res, "Impossible de supprimer l'article");
  return { ...data, success: getApiMessage(data) };
};

/**************************** Update shopping-posts  ******************************/
const updatePost = async (
  _id: string,
  title: string,
  count: number,
  unit: string,
  priorityColor: Priority
): Promise<ApiResponse> => {
  if (!title || !count || priorityColor === undefined) {
    throw Error("Tous les champs sont obligatoires");
  }

  const res = await fetchWithAuth(`/api/shopping-posts/${_id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ title, count, unit, priorityColor }),
  });

  const data = await readApiResponse<ApiResponse>(res, "Impossible de mettre a jour l'article");
  return { ...data, success: getApiMessage(data) };
};

/**************************** Toggle checked shopping-post  ******************************/
export async function clearCheckedPosts() {
  const response = await fetchWithAuth("/api/shopping-posts/checked", { method: "DELETE" });
  await readApiResponse<ApiResponse>(response, "Impossible de retirer les articles achetés");
}

const toggleCheckedPost = async (_id: string, checked: boolean): Promise<ApiResponse> => {
  const res = await fetchWithAuth(`/api/shopping-posts/${_id}/check`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ checked }),
  });

  const data = await readApiResponse<ApiResponse>(res, "Impossible de mettre a jour l'article");
  return { ...data, success: getApiMessage(data) };
};

/**************************** Generation IA de liste de courses  ******************************/
const generateAiShoppingList = async (description: string): Promise<{ items: AiShoppingItem[]; success?: string }> => {
  if (!description.trim()) {
    throw Error("Decris ce dont tu as besoin");
  }

  const res = await fetchWithAuth("/api/shopping-posts/ai-generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ description }),
  });

  const data = await readApiResponse<AiGenerateResponse>(res, "Impossible de generer la liste avec l'IA");

  return {
    items: data.data?.items || data.items || [],
    success: getApiMessage(data),
  };
};

export {
  getPosts,
  createPost,
  deletePost,
  updatePost,
  toggleCheckedPost,
  generateAiShoppingList,
};
