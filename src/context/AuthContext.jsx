import { createContext, useEffect, useState, useContext } from "react";
import { useIdleTimer } from "react-idle-timer";
import { supabase } from "../supabaseClient";

const AuthContext = createContext();

export const AuthContextProvider = ({ children }) => {
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true); // Add loading state

  // Load user from localStorage on mount
  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (storedUser) {
      setUserData(JSON.parse(storedUser));
    }
    setLoading(false); // Set loading to false after initialization
  }, []);

  // Idle timer callback
  const handleOnIdle = () => {
    if (userData) {
      signOut();
      alert("You have been signed out due to inactivity.");
    }
  };

  // Initialize the idle timer
  useIdleTimer({
    timeout: 30 * 60 * 1000, // Time out after 30 minutes
    onIdle: handleOnIdle,
    debounce: 500
  });

  // Sign up (insert into 'employee' table)
  const signUpNewUser = async (username, password, role) => {
    // Check if the username already exists
    const { data: existingUser, error: checkError } = await supabase
      .from('employee')
      .select('*')
      .eq('username', username)
      .single();

    if (existingUser) {
      return { success: false, message: "Username already exists." };
    }

    if (checkError && checkError.code !== 'PGRST116') {
      console.error("Error checking existing user:", checkError);
      return { success: false, message: checkError.message };
    }

    const { data, error } = await supabase
      .from('employee')
      .insert([{ username, password, role }]);

    if (error) {
      console.error("Error inserting user:", error);
      return { success: false, message: error.message };
    }

    return { success: true, message: "Successfully registered.", data };
  };


// Sign in (custom auth logic)
const signInUser = async (username, password) => {
  try {
    const { data: user, error } = await supabase
      .from('employee')
      .select('*')
      .eq('username', username.trim())   // safer match
      .maybeSingle();                    // safer than .single()

    if (error) {
      console.error("Error fetching user:", error);
      return { success: false, message: "Error fetching user" };
    }

    if (!user || user.password !== password) {
      return { success: false, message: "Invalid username or password." };
    }

    // Save session to state and localStorage
    setUserData(user);
    localStorage.setItem("user", JSON.stringify(user));

    return { success: true, message: "Login successful", user };
  } catch (err) {
    console.error("Unexpected error:", err);
    return { success: false, message: "Unexpected error occurred" };
  }
};

  // Sign out
  const signOut = () => {
    localStorage.removeItem("user");
    setUserData(null);
  };

  // Set New Gold Price
  const setNewPrice = async (price, nowFormatted) => {
    const { data, error } = await supabase
      .from('goldprice')
      .insert([{ price: price, dateupdated: nowFormatted }]);

    if (error) {
      console.error("Error inserting user:", error);
      return { success: false, message: error.message };
    }

    return { success: true, message: "Successfully added.", data };
  };

  return (
    <AuthContext.Provider
      value={{
        signUpNewUser,
        signInUser,
        signOut,
        setNewPrice,
        userData,
        loading
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};


export const UserAuth = () => {
  return useContext(AuthContext);
};
