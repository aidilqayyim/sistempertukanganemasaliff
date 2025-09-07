import React, { useState, useEffect } from 'react';
import { UserAuth } from '../../context/AuthContext';
import { supabase } from '../../supabaseClient';

const EmployeeListing = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('');
  const [passwordsMatch, setPasswordsMatch] = useState(true);
  const [visiblePasswordIndex, setVisiblePasswordIndex] = useState(null);
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const { signUpNewUser } = UserAuth();

  useEffect(() => {
    if (password || confirmPassword) {
      setPasswordsMatch(password === confirmPassword);
    } else {
      setPasswordsMatch(true);
    }
  }, [password, confirmPassword]);

  useEffect(() => {
    const getData = async () => {
      const { data, error } = await supabase.from('employee').select('*');
      if (error) setError(error.message);
      else setData(data);
    };
    getData();
  }, []);

  if (error) window.alert(`Error: ${error}`);

  const handleSignUp = async (e) => {
    e.preventDefault();
    if (!username || !password || !confirmPassword || !role) return alert('Please fill in all fields.');
    if (username.length > 20) return alert('Username cannot exceed 20 characters.');
    if (password.length > 60) return alert('Password cannot exceed 60 characters.');
    if (password.length < 6) return alert('Password must be at least 6 characters.');
    if (!passwordsMatch) return alert("Passwords don't match.");
    if (!window.confirm(`Are you sure you want to add ${username} as ${role}?`)) return;

    setLoading(true);
    try {
      const result = await signUpNewUser(username, password, role);
      if (result.success) {
        setUsername('');
        setPassword('');
        setConfirmPassword('');
        setRole('');
        alert(result.message);
        window.location.reload();
      } else {
        alert(result.message);
      }
    } catch {
      alert('An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (usernameToDelete) => {
    const confirmDelete = window.confirm(`Are you sure you want to delete ${usernameToDelete}?`);
    if (!confirmDelete) return;

    setLoading(true);
    try {
        const { error } = await supabase
        .from('employee')
        .delete()
        .eq('username', usernameToDelete);

        if (error) {
        alert(`Error deleting employee: ${error.message}`);
        } else {
        alert(`${usernameToDelete} has been deleted.`);
        // Refresh the employee list
        const { data, error } = await supabase.from('employee').select('*');
        if (error) {
            setError(error.message);
        } else {
            setData(data);
        }
        }
    } catch (err) {
        alert('An unexpected error occurred.');
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Employee Table */}
      <div className="bg-white shadow-md rounded-xl">
        <div className="border-b bg-yellow-50 p-5">
          <h2 className="text-xl font-bold text-yellow-700">Employees</h2>
        </div>
        <div className="p-6">
          <table className="w-full table-auto text-sm border">
            <thead className="bg-yellow-600 text-white">
              <tr>
                <th className="p-2 border">No</th>
                <th className="p-2 border">Username</th>
                <th className="p-2 border">Password</th>
                <th className="p-2 border">Role</th>
                <th className="p-2 border">Action</th>
              </tr>
            </thead>
            <tbody>
              {data.length ? (
                data.map((item, index) => (
                  <tr key={item.username} className={`text-center hover:bg-gray-200 duration-200 text-gray-700 ${index % 2 === 0 ? 'bg-gray-50' : 'bg-gray-100'}`}>
                    <td className="p-2 border">{index + 1}</td>
                    <td className="border">{item.username}</td>
                    <td className="border">
                      <div className="flex justify-center items-center space-x-2">
                        <span>{visiblePasswordIndex === index ? item.password : '•'.repeat(item.password.length)}</span>
                        <button
                          type="button"
                          className="text-blue-600 text-xs underline"
                          onClick={() => setVisiblePasswordIndex(visiblePasswordIndex === index ? null : index)}
                        >
                          {visiblePasswordIndex === index ? 'Hide' : 'Show'}
                        </button>
                      </div>
                    </td>
                    <td className="border">{item.role}</td>
                    <td className="border">
                      <button onClick={() => handleDelete(item.username)} className="text-red-700 text-[13.5px] underline">Delete</button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan="5" className="text-center text-gray-500 py-4">No employees found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Employee Form */}
      <div className="bg-white shadow-md rounded-xl">
        <div className="border-b bg-yellow-50 p-5">
          <h2 className="text-xl font-bold text-yellow-700">Add an Employee</h2>
        </div>
        <div className="p-6">
          <form onSubmit={handleSignUp} className="space-y-4">
            {[{
              label: 'Username',
              type: 'text',
              value: username,
              onChange: (value) => {
                if (value.length > 20) {
                  alert('Username cannot exceed 20 characters.');
                  return;
                }
                setUsername(value);
              },
              id: 'username',
            }, {
              label: 'Password',
              type: 'password',
              value: password,
              onChange: (value) => {
                if (value.length > 60) {
                  alert('Password cannot exceed 60 characters.');
                  return;
                }
                setPassword(value);
              },
              id: 'password',
            }, {
              label: 'Confirm Password',
              type: 'password',
              value: confirmPassword,
              onChange: (value) => {
                if (value.length > 60) {
                  alert('Password cannot exceed 60 characters.');
                  return;
                }
                setConfirmPassword(value);
              },
              id: 'confirm-password',
            }].map(({ label, type, value, onChange, id, maxLength }, idx) => (
              <div key={idx} className="flex items-center space-x-10 text-sm">
                <label htmlFor={id} className="w-40 text-gray-600">{label} :</label>
                <input
                  id={id}
                  type={type}
                  value={value}
                  onChange={(e) => onChange(e.target.value)}
                  maxLength={maxLength}
                  className="border border-gray-300 rounded px-3 py-2 w-64 focus:outline-none focus:ring-2 focus:ring-yellow-500"
                />
              </div>
            ))}

            <div className="flex items-center space-x-10">
              <label htmlFor="role" className="w-40 text-gray-600">Role :</label>
              <select
                id="role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="border border-gray-300 rounded px-3 py-2 w-64 focus:outline-none focus:ring-2 focus:ring-yellow-500 text-sm"
              >
                <option value="" disabled>Select a role</option>
                <option value="Admin">Admin</option>
                <option value="Employee">Employee</option>
              </select>
            </div>

            <button
              type="submit"
              className="bg-yellow-700 text-white px-4 py-2 rounded hover:bg-yellow-900 focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:ring-offset-2 duration-100"
            >
              {loading ? 'Adding...' : 'Add'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default EmployeeListing;
