import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { Toaster } from "react-hot-toast";
import DialogProvider from "./components/DialogProvider";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Toaster
      position="top-right"
      toastOptions={{
        success: {
          duration: 3000,
          style: {
            background: "#157d78", // brand-700
            color: "#fff",
          },
        },
        error: {
          duration: 4000,
          style: {
            background: "#b91c1c", // red-700, darker so white text is easy to read
            color: "#fff",
          },
        },
      }}
    />
    <DialogProvider>
      <App />
    </DialogProvider>
  </React.StrictMode>
);