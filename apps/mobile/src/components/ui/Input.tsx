import {TextInput, StyleSheet,Text, View,Pressable} from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import{useState} from 'react'
type InputProps ={
    label: string;
    value: string;
    onChangeText: (text:string)=>void;
    placeholder: string;
    secure?: boolean;
    error?: string;

}

export default function Input({value,onChangeText,placeholder,label,secure=false,error}: InputProps){
    const[hidden,setHidden]= useState(secure)
    
    return(
        <View style={styles.container}>
            <Text style={styles.label}>{label}</Text>

            <View  style={[styles.fieldRow, error && styles.fieldRowError]}>
           
            <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} style={styles.input} secureTextEntry={secure && hidden}/>
            {secure && (
                <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                    hidden ? 'Afficher le mot de passe' : 'Masquer le mot de passe'
                }
                onPress={() => setHidden(!hidden)}
                style={styles.toggle}
                >
                <Ionicons
                    name={hidden ? 'eye-outline' : 'eye-off-outline'}
                    size={20}
                    color="#78716C"
                />
                </Pressable>
            )}
          </View>
          {error && <Text style={styles.errorText}>{error}</Text>}
        </View>
    )
}
const styles = StyleSheet.create({
    input: {
        flex: 1,
        minHeight: 52,
        paddingVertical: 12,
        color: '#272421',
        },
        label: {
            fontSize: 14,
            color: '#78716C',
         },
         container: {
            width: '100%',
            gap: 6,
            },
         toggle: {
                width: 44,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
                },
         fieldRow: {
                width: '100%',
                minHeight: 52,
                flexDirection: 'row',
                alignItems: 'center',
                borderWidth: 1,
                borderColor: '#D8D2C8',
                borderRadius: 12,
                backgroundColor: '#FFFFFF',
                paddingLeft: 12,
                paddingRight: 4,
                },
                fieldRowError: {
                 borderColor: '#D62828',
               },

                errorText: {
                color: '#D62828',
                fontSize: 11,
                marginTop: 2,
                },
})