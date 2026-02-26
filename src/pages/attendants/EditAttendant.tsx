import React, { useState } from 'react';
import { Save, X } from 'lucide-react';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import axios from 'axios';

interface EditAttendantProps {
  attendant: {
    attendance_id: number;
    attendant_name: string;
    phone: string;
    location: string;
    password: string;
  };
  onClose: () => void;
  refreshAttendants: () => void;
}

const EditAttendant: React.FC<EditAttendantProps> = ({ attendant, onClose, refreshAttendants }) => {
  const token = useSelector((state: RootState) => state.auth.token);
  const [formData, setFormData] = useState({
    ...attendant,
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate passwords if user is changing them
    if (formData.password && formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    try {
      // Prepare update payload; only send password if provided
      const payload: any = {
        attendant_name: formData.attendant_name,
        phone: formData.phone,
        location: formData.location
      };
      if (formData.password) {
        payload.password = formData.password;
      }

      await axios.patch(`${import.meta.env.VITE_ROUTE_API_URL}/attendent/${attendant.attendance_id}`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );
      refreshAttendants();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update attendant');
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800 mt-4">Edit Attendant</h1>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-full text-gray-700 hover:bg-gray-200 transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="bg-white shadow-md rounded-lg p-6">
        {error && (
          <div className="mb-4 p-4 bg-red-100 text-red-700 rounded-md">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Attendant Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700">
              Attendant Name
            </label>
            <input
              type="text"
              name="attendant_name"
              value={formData.attendant_name}
              onChange={handleChange}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm 
                         focus:outline-none focus:border-blue-500"
              required
            />
          </div>

          {/* Phone Number */}
          <div>
            <label className="block text-sm font-medium text-gray-700">
              Phone Number
            </label>
            <input
              type="text"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm 
                         focus:outline-none focus:border-blue-500"
              required
            />
          </div>

          {/* Location */}
          <div>
            <label className="block text-sm font-medium text-gray-700">
              Location
            </label>
            <input
              type="text"
              name="location"
              value={formData.location}
              onChange={handleChange}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm 
                         focus:outline-none focus:border-blue-500"
              required
            />
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Password
            </label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm 
                         focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Confirm Password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Confirm Password
            </label>
            <input
              type="password"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm 
                         focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex justify-end space-x-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md 
                       text-gray-700 bg-white hover:bg-gray-50 transition-colors"
          >
            <X className="h-4 w-4 mr-2" />
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md 
                       text-white bg-red-600 hover:bg-green-700 transition-colors shadow"
          >
            <Save className="h-4 w-4 mr-2" />
            Update 
          </button>
        </div>
      </form>
    </div>
  );
};

export default EditAttendant;
