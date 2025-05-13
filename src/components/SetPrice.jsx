import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { UserAuth } from '../context/AuthContext';

const SetPrice = () => {
  const [data, setData] = useState([]);
  const [error, setError] = useState(null);

  const [price, setPrice] = useState("");
  const [loading, setLoading] = useState("");
  const { setNewPrice } = UserAuth();

  const nowFormatted = new Date().toLocaleString('en-MY', {
    timeZone: 'Asia/Kuala_Lumpur',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  
    useEffect(() => {
      const getData = async () => {
        const { data, error } = await supabase
          .from('goldprice') // replace with your table
          .select('*')
          .order('dateupdated', { ascending: false })
          .limit(1);
        if (error) {
          setError(error.message);
        } else {
          setData(data);
        }
      };
  
      getData();
    }, []);
  
    if (error) window.alert("Error : ");

    const handleSetPrice = async (e) => {
        e.preventDefault()

        // Check if all fields have values
        if (!price) {
            window.alert("Please fill in all the fields.");
            return;
        }

        const confirm = window.confirm(`Are you sure you want to set ${price} as current gold price?`);
        if (!confirm) return; // Cancelled by user

        setLoading(true)

        // Ensure price has exactly two decimal places
        let formattedPrice = parseFloat(price).toFixed(2);

        try{
            const result = await setNewPrice(formattedPrice, nowFormatted)

            if (result.success) {
                setPrice('');
                window.alert(result.message);
            } else {
                window.alert(result.message);
            }
        } catch (error) {
            window.alert("Error : ", error);
            console.error("Error inserting price:", error);
        } finally {
            setLoading(false);
        }
    };
  

  return (
    <div className='space-y-3'>
        <div className="bg-white shadow-md rounded-md mb-6">
            <div className="border-b p-4 bg-yellow-50">
                <h2 className="text-xl font-bold text-yellow-700">Gold Price</h2>
            </div>
            <div className="p-6">
                <div className="grid grid-cols-2 gap-y-3 w-[40%]">
                    <div className="text-gray-600">Gold Price /g :</div>
                    <div className="text-right font-semibold text-xl"><span>RM </span>{data[0]?.price}<span className='text-gray-500 text-xs font-normal'> /g</span></div>
                    <div className="text-gray-600">Last Updated :</div>
                    <div className="text-right">{data[0] && new Date(data[0].dateupdated).toLocaleString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                    })}</div>
                </div>
            </div>
        </div>

        {/* Set Gold Price Section */}
        <div className="bg-white shadow-md rounded-md">
            <div className="border-b p-4 bg-yellow-50">
                <h2 className="text-xl font-bold text-yellow-700">Set Gold Price</h2>
            </div>
            <div className="p-6 min-w-[65%]">
                <form onSubmit={handleSetPrice} className="flex flex-row items-center space-x-14">
                    <label htmlFor="price" className="text-gray-600">Enter Gold Price (as of current date) :</label>
                    <div className="flex space-x-4">
                        <input type="text" id="price" onChange={(e) => setPrice(e.target.value)} className="border w-40 border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-yellow-500" />
                        <button type="submit" className="bg-yellow-700 text-white px-4 py-2 rounded hover:bg-yellow-900 focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:ring-offset-2 duration-200">
                            Submit
                        </button>
                    </div>
                </form>
            </div>
        </div>
    </div>
  )
}

export default SetPrice