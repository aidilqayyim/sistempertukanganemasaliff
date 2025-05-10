import React from 'react'
import NavBar from './NavBar'
import { Outlet } from 'react-router-dom'

const Layout = () => {
  return (
    <div className='flex h-auto bg-gray-100'>
        <NavBar />
        <main className='flex-1 p-6'>
            <Outlet />
        </main>
    </div>
  )
}

export default Layout