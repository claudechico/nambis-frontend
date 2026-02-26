// src/store/slices/customerSlice.ts
import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface CustomerState {
  id: number | null;
  name: string;
  email: string;
}

const initialState: CustomerState = {
  id: null,
  name: '',
  email: '',
};

const customerSlice = createSlice({
  name: 'customer',
  initialState,
  reducers: {
    setCustomer: (
      state,
      action: PayloadAction<{ id: number; name: string; email: string }>
    ) => {
      state.id = action.payload.id;
      state.name = action.payload.name;
      state.email = action.payload.email;
    },
    clearCustomer: (state) => {
      state.id = null;
      state.name = '';
      state.email = '';
    },
  },
});

export const { setCustomer, clearCustomer } = customerSlice.actions;
export default customerSlice.reducer;
