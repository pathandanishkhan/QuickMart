
import API from "./axios";

export const registerUser = async (userData) => {
    const response = await API.post("/auth/register", userData);
    return response.data;
};

export const loginUser = async (userData) => {
    const response = await API.post("/auth/login", userData);
    return response.data;
};

export const getCurrentUser = async () => {
    const response = await API.get("/auth/get-me");
    return response.data;
};
