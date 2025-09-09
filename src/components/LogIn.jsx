import React, { useState } from 'react'
import { UserAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const LogIn = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false)

  const [loading, setLoading] = useState(false);

  const { signInUser } = UserAuth();
  const navigate = useNavigate();

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const handleSignIn = async (e) => {
    e.preventDefault()


    // Check if all fields have values
    if (!username || !password) {
        window.alert("Please fill in all the fields.");
        return;
    }

    if(password.length < 6) {
      window.alert("Password must be a minimum of 6 characters.")
      return;
    }

    setLoading(true);
    try {
      const result = await signInUser(username, password)

      if (result.success) {
        setUsername('');
        setPassword('');
        navigate('/dashboard')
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
    <div className='flex justify-center items-center w-full min-h-screen bg-gray-100'>
      <div className="rounded-lg sm:w-[420px] w-[350px] bg-white shadow-md overflow-hidden">
        {/* Header with gold background */}
        <div className="bg-yellow-700 py-4 px-6">
          <h1 className='text-center font-bold text-white text-xl'>PERTUKANGAN EMAS ALIFF</h1>
        </div>
        
        <div className="p-8">
          <form className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Username</label>
              <input 
                onChange={(e) => setUsername(e.target.value)}
                type="email" 
                placeholder="Enter your username" 
                className="block w-full rounded-md border border-gray-300 p-3 text-sm shadow-sm focus:border-yellow-600 focus:outline-none focus:ring-1 focus:ring-yellow-600 duration-200"
              />
            </div>
                  
            <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <div className="relative">
                <input
                  onChange={(e) => setPassword(e.target.value)}
                  type={showPassword ? "text" : "password"} 
                  placeholder="Enter your password" 
                  className="block w-full rounded-md border border-gray-300 p-3 text-sm shadow-sm focus:border-yellow-600 focus:outline-none focus:ring-1 focus:ring-yellow-600 duration-200"
                />
                <button 
                  type="button" 
                  onClick={togglePasswordVisibility} 
                  className="absolute inset-y-0 right-0 flex items-center pr-4 text-sm text-gray-500 hover:text-yellow-700"
                >
                  {showPassword ? (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                    </svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
                  
            <div className="pt-3">
              <button onClick={handleSignIn}
                type="submit"
                disabled={loading}
                className="w-full rounded-md bg-yellow-700 py-3 text-sm font-medium text-white hover:bg-yellow-900 duration-200 flex items-center justify-center disabled:bg-gray-400"
              >
                  {loading ? 'Logging In...' : 'Log In'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

export default LogIn