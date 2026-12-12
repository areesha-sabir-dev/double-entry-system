import { io } from "socket.io-client";
import { SERVER_URL } from "../services/api";
import { getToken } from "./authStore";

export const socket = io(SERVER_URL, {
  autoConnect: false,
  // Long polling needs every request to reach the same server, which Vercel does not promise
  transports: ["websocket"],
  // Read the token on every (re)connect so a fresh login is picked up
  auth: (cb) => cb({ token: getToken() }),
});
