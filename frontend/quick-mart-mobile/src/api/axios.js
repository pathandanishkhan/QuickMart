
import axios from "axios";

const API = axios.create({
    baseURL: "http://10.53.141.119:5000/api",
    timeout: 60000,
    headers: {
        "Content-Type": "application/json",
    },
});

export default API;
