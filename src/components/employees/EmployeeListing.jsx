import React, {useState} from 'react'
import { UserAuth } from '../../context/AuthContext';

const EmployeeListing = () => {
  const password = '112233';
  const [email, setEmail] = useState("");
  const [show, setShow] = useState(false);

  const {session} = UserAuth();
  console.log(session);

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
                            <tr className="text-sm">
                            <td className="p-2 border text-center">1</td>
                            <td className="pl-4 border">Ipan</td>
                            <td className="pl-4 border">
                                <div className="flex items-center">
                                    <span className="mr-2">
                                        {show ? password : password.replace(/./g, '•')}
                                    </span>
                                    <button onClick={() => setShow(!show)} className="text-blue-500 text-sm hover:underline">
                                        {show ? 'Hide' : 'Show'}
                                    </button>
                                </div>
                            </td>
                            <td className="pl-4 border">Employee</td>
                            <td className="border text-center">
                                <button className="text-red-700 underline">Delete</button>
                            </td>
                            </tr>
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
                <form className='flex-col space-y-4'>
                    <div className='flex items-center space-x-10'>
                        <label for="name" className="text-gray-600">Username : </label>
                        <input type="text" id="name" className="border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-yellow-500" />
                    </div>
                    <div className='flex items-center space-x-10'>
                        <label for="pass" className="text-gray-600">Password : </label>
                        <input type="password" id="pass" className="border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-yellow-500" />
                    </div>
                    <div className='flex items-center space-x-10'>
                        <label for="role" className="text-gray-600">Role : </label>
                        <select id="role" className="border border-gray-300 rounded pl-3 pr-4 py-2 focus:outline-none focus:ring-2 focus:ring-yellow-500">
                            <option value="" disabled selected>Select a role</option>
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