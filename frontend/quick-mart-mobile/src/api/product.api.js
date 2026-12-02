
import API from "./axios";

export const getAllProducts = async () => {
    const response = await API.get("/products");
    return response.data;
};

export const getProductById = async (productId) => {
    const response = await API.get(`/products/${productId}`);
    return response.data;
};

export const uploadProduct = async (productData) => {
    const response = await API.post(
        "/products/upload",
        productData
    );

    return response.data;
};
