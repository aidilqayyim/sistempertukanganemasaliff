import React, {useState, useEffect} from 'react'
import { UserAuth } from '../../context/AuthContext';
import { supabase } from '../../supabaseClient';

const EmployeeListing = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordsMatch, setPasswordsMatch] = useState(true);
  const [role, setRole] = useState("")

  const [loading, setLoading] = useState("")
  const [visiblePasswordIndex, setVisiblePasswordIndex] = useState(null);
  const { signUpNewUser } = UserAuth();

  const [data, setData] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Only validate if both fields have values
    if (password || confirmPassword) {
      setPasswordsMatch(password === confirmPassword);
    } else {
      setPasswordsMatch(true); // Don't show error when fields are empty
    }
  }, [password, confirmPassword]);

  useEffect(() => {
      const getData = async () => {
        const { data, error } = await supabase
          .from('employee') // replace with your table
          .select('*')
        if (error) {
          setError(error.message);
        } else {
          setData(data);
        }
      };
  
      getData();
    }, []);

    if (error) window.alert("Error : ");

  const handleSignUp = async (e) => {
    e.preventDefault()


    // Check if all fields have values
    if (!username || !password || !confirmPassword || !role) {
        window.alert("Please fill in all the fields.");
        return;
    }

    if(password.length < 6 || confirmPassword.length < 6) {
      window.alert("Password must be a minimum of 6 characters.")
      return;
    } else if (!passwordsMatch) {
      window.alert("Passwords don't match.");
      return;
    }

    const confirm = window.confirm(`Are you sure you want to add ${username} as ${role}?`);
    if (!confirm) return; // Cancelled by user

    setLoading(true)

    try{
        const result = await signUpNewUser(username, password, role)

        if (result.success) {
            setUsername('');
            setPassword('');
            setConfirmPassword('');
            setRole('');
            window.alert(result.message);
        } else {
            window.alert(result.message);
        }
    } catch (error) {
        window.alert("an error occured");
    } finally {
        setLoading(false);
    }
  };

  return (
    <div>
        <div className="bg-white shadow-md rounded-md mb-6">
            <div className="border-b p-4 bg-yellow-50">
                <h2 className="text-xl font-bold text-yellow-700">Employees</h2>
            </div>
            <div className="p-6">
                <div className="">
                    <table className="min-w-full table-auto border">
                        <thead>
                            <tr className="bg-yellow-600 text-white text-sm">
                            <th className="p-2 border">No</th>
                            <th className="p-2 border">Employee Username</th>
                            <th className="p-2 border">Password</th>
                            <th className="p-2 border">Role</th>
                            <th className="p-2 border"></th>
                            </tr>
                        </thead>
                        <tbody>
                            { 
                                data && data.length ? (
                                    data.map((item, index) => (
                                        <tr key={item.username} className="text-sm">
                                            <td className="p-2 border text-center">{index + 1}</td>
                                            <td className="border text-center">{item.username}</td>
                                            <td className="border">
                                                <div className="flex items-center justify-center">
                                                    <span className="mr-2">
                                                        {visiblePasswordIndex === index ? item.password : item.password.replace(/./g, '•')}
                                                    </span>
                                                    <button onClick={() => {setVisiblePasswordIndex(visiblePasswordIndex === index ? null : index);}} className="text-blue-500 text-sm hover:underline">
                                                        {visiblePasswordIndex === index ? 'Hide' : 'Show'}
                                                    </button>
                                                </div>
                                            </td>
                                            <td className="border text-center">{item.role}</td>
                                            <td className="border text-center">
                                                <button className="text-red-700 underline">Delete</button>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <p></p>
                                )
                            }
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
        <div className="bg-white shadow-md rounded-md mb-6 w-full">
            <div className="border-b p-4 bg-yellow-50">
                <h2 className="text-xl font-bold text-yellow-700">Add an Employee</h2>
            </div>
            <div className="p-6 flex flex-col">
                <form onSubmit={handleSignUp} className='flex-col space-y-4'>
                    <div className='flex items-center space-x-10'>
                        <label htmlFor="name" className="text-gray-600">Username : </label>
                        <input onChange={(e) => setUsername(e.target.value)} value={username} type="text" id="name" className="border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-yellow-500" />
                    </div>
                    <div className='flex items-center space-x-10'>
                        <label htmlFor="pass" className="text-gray-600">Password : </label>
                        <input onChange={(e) => setPassword(e.target.value)}type="password" id="pass" className="border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-yellow-500" />
                    </div>
                    <div className='flex items-center space-x-10'>
                        <label htmlFor="pass2" className="text-gray-600">Confirm Password : </label>
                        <input onChange={(e) => setConfirmPassword(e.target.value)}type="password" id="pass2" className="border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-yellow-500" />
                    </div>

                    <div className='flex items-center space-x-10'>
                        <label htmlFor="role" className="text-gray-600">Role : </label>
                        <select id="role" value={role} onChange={(e) => setRole(e.target.value)} className="border border-gray-300 rounded pl-3 pr-4 py-2 focus:outline-none focus:ring-2 focus:ring-yellow-500">
                            <option value="" disabled>Select a role</option>
                            <option value="Admin">Admin</option>
                            <option value="Employee" >Employee</option>
                        </select>
                    </div>
                    <button type="submit" className="bg-yellow-700 text-white px-4 py-2 rounded hover:bg-yellow-900 focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:ring-offset-2 duration-200">
                        Add
                    </button>
                </form>
            </div>
        </div>
    </div>
  )
}

export default EmployeeListing