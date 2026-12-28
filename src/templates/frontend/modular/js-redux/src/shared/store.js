import { configureStore } from "@reduxjs/toolkit";
import counterReducer from "../modules/counter/counterSlice.js";

export const store = configureStore({
  reducer: {
    counter: counterReducer,
  },
});
