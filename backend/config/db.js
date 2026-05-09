import mongoose from "mongoose";

export const  connectDB = async () =>{

    const mongoUri = process.env.MONGODB_URI || 'mongodb+srv://kunjm:test123@cluster0.tfpan.mongodb.net/';
    await mongoose.connect(mongoUri).then(()=>console.log("DB Connected"));
   
}


// add your mongoDB connection string above.
// Do not use '@' symbol in your databse user's password else it will show an error.
