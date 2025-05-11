import React from 'react'

const SetPrice = () => {
  return (
    <div className='space-y-3'>
        <div className="bg-white shadow-md rounded-md mb-6">
            <div className="border-b p-4 bg-yellow-50">
                <h2 className="text-xl font-bold text-yellow-700">Gold Price</h2>
            </div>
            <div className="p-6">
                <div className="grid grid-cols-2 gap-y-3 w-[40%]">
                    <div className="text-gray-600">Gold Price /g :</div>
                    <div className="text-right font-semibold text-xl">RM445.50 <span className='text-gray-500 text-sm font-normal'>/g</span></div>
                    <div className="text-gray-600">Last Updated :</div>
                    <div className="text-right">11/5/2025 08:20 AM</div>
                </div>
            </div>
        </div>

        {/* Set Gold Price Section */}
        <div className="bg-white shadow-md rounded-md">
            <div className="border-b p-4 bg-yellow-50">
                <h2 className="text-xl font-bold text-yellow-700">Set Gold Price</h2>
            </div>
            <div className="p-6 w-[60%]">
                <form className="flex flex-row items-center justify-between">
                    <label htmlFor="price" className="text-gray-600">Enter Gold Price (as of current date) :</label>
                    <div className="flex space-x-4">
                        <input type="text" id="price" className="border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-yellow-500" />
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